import base64
import json
import urllib.parse
from datetime import date, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.test import Client, TestCase, override_settings
from django.urls import reverse

from .models import GoogleAccount, MatchResult, PlayerSkinProgress
from .multiplayer import room_manager
from .skins import STANDARD_SKIN_IDS, apply_match_to_stats, evaluate_skin_progress

User = get_user_model()


def _fake_id_token(claims: dict) -> str:
    header = base64.urlsafe_b64encode(b'{"alg":"RS256","typ":"JWT"}').rstrip(b'=').decode('ascii')
    payload = base64.urlsafe_b64encode(json.dumps(claims).encode('utf-8')).rstrip(b'=').decode('ascii')
    return f'{header}.{payload}.signature'


class HoleGameTests(TestCase):
    def setUp(self):
        self.client = Client()
        room_manager.reset()

    def test_index_view_renders_and_sets_csrf_cookie(self):
        response = self.client.get(reverse('game:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, '<title>WHOLE.IO</title>')
        self.assertContains(response, 'favicon.svg')
        self.assertIn('csrftoken', response.cookies)

    def test_submit_score_and_leaderboard_ranking(self):
        url = reverse('game:submit_score_api')
        first_res = self.client.post(
            url,
            data=json.dumps({
                'player_name': 'Alice',
                'skin': 'cyan',
                'mode': 'classic',
                'difficulty': 'hard',
                'score': 1500,
                'objects_eaten': 42,
                'holes_eaten': 1,
                'max_radius': 64.5,
                'rank': 1,
                'duration_seconds': 120,
            }),
            content_type='application/json',
        )
        self.assertEqual(first_res.status_code, 201)
        first_data = first_res.json()
        self.assertEqual(first_data['global_rank'], 1)
        self.assertEqual(first_data['saved']['difficulty'], 'hard')

        second_res = self.client.post(
            url,
            data=json.dumps({
                'player_name': 'Bob',
                'skin': 'magma',
                'mode': 'classic',
                'difficulty': 'hard',
                'score': 900,
                'objects_eaten': 25,
                'holes_eaten': 0,
                'max_radius': 48.0,
                'rank': 2,
                'duration_seconds': 120,
            }),
            content_type='application/json',
        )
        self.assertEqual(second_res.status_code, 201)
        second_data = second_res.json()
        self.assertEqual(second_data['global_rank'], 2)
        self.assertEqual(len(second_data['leaderboard']['entries']), 2)
        self.assertEqual(second_data['leaderboard']['entries'][0]['player_name'], 'Alice')
        self.assertEqual(second_data['leaderboard']['stats']['total_matches'], 2)
        self.assertEqual(second_data['leaderboard']['stats']['high_score'], 1500)

    def test_leaderboard_filters_by_mode_and_difficulty(self):
        MatchResult.objects.create(player_name='BlitzPro', mode='blitz', difficulty='easy', score=2200)
        MatchResult.objects.create(player_name='ClassicPro', mode='classic', difficulty='extreme', score=1800)

        blitz_res = self.client.get(reverse('game:leaderboard_api'), {'mode': 'blitz', 'difficulty': 'easy'})
        self.assertEqual(blitz_res.status_code, 200)
        entries = blitz_res.json()['entries']
        self.assertEqual(len(entries), 1)
        self.assertEqual(entries[0]['player_name'], 'BlitzPro')

        bad_mode = self.client.get(reverse('game:leaderboard_api'), {'mode': 'invalid'})
        self.assertEqual(bad_mode.status_code, 400)

        bad_diff = self.client.get(reverse('game:leaderboard_api'), {'difficulty': 'impossible'})
        self.assertEqual(bad_diff.status_code, 400)

    def test_submit_score_rejects_invalid_payloads(self):
        url = reverse('game:submit_score_api')

        bad_json = self.client.post(url, data='not-json', content_type='application/json')
        self.assertEqual(bad_json.status_code, 400)

        negative_score = self.client.post(
            url,
            data=json.dumps({'player_name': 'Hacker', 'mode': 'classic', 'difficulty': 'normal', 'score': -50}),
            content_type='application/json',
        )
        self.assertEqual(negative_score.status_code, 400)

        bad_mode = self.client.post(
            url,
            data=json.dumps({'player_name': 'User', 'mode': 'unknown', 'score': 100}),
            content_type='application/json',
        )
        self.assertEqual(bad_mode.status_code, 400)

        bad_diff = self.client.post(
            url,
            data=json.dumps({'player_name': 'User', 'mode': 'classic', 'difficulty': 'godmode', 'score': 100}),
            content_type='application/json',
        )
        self.assertEqual(bad_diff.status_code, 400)

    def test_signup_login_logout_and_authenticated_score_tracking(self):
        signup_url = reverse('game:signup_api')
        login_url = reverse('game:login_api')
        logout_url = reverse('game:logout_api')
        me_url = reverse('game:auth_me_api')

        # Mismatched passwords rejected
        bad_signup = self.client.post(
            signup_url,
            data=json.dumps({
                'username': 'VoidHero',
                'password': 'secret123',
                'password_confirm': 'wrong123',
            }),
            content_type='application/json',
        )
        self.assertEqual(bad_signup.status_code, 400)

        # Successful signup signs user in immediately
        ok_signup = self.client.post(
            signup_url,
            data=json.dumps({
                'username': 'VoidHero',
                'email': 'hero@example.com',
                'password': 'secret123',
                'password_confirm': 'secret123',
            }),
            content_type='application/json',
        )
        self.assertEqual(ok_signup.status_code, 201)
        self.assertTrue(ok_signup.json()['authenticated'])
        self.assertEqual(ok_signup.json()['username'], 'VoidHero')

        # Duplicate username (case-insensitive) rejected
        dup_signup = self.client.post(
            signup_url,
            data=json.dumps({
                'username': 'voidhero',
                'password': 'secret123',
                'password_confirm': 'secret123',
            }),
            content_type='application/json',
        )
        self.assertEqual(dup_signup.status_code, 409)

        # Authenticated score submission associates MatchResult with user & updates stats
        score_res = self.client.post(
            reverse('game:submit_score_api'),
            data=json.dumps({
                'player_name': 'IgnoredGuestName',
                'skin': 'cyan',
                'mode': 'classic',
                'difficulty': 'normal',
                'score': 2400,
                'objects_eaten': 60,
                'holes_eaten': 2,
                'max_radius': 80.0,
                'rank': 1,
                'duration_seconds': 120,
            }),
            content_type='application/json',
        )
        self.assertEqual(score_res.status_code, 201)
        score_data = score_res.json()
        self.assertEqual(score_data['saved']['player_name'], 'VoidHero')
        self.assertEqual(score_data['auth']['stats']['matches'], 1)
        self.assertEqual(score_data['auth']['stats']['best_score'], 2400)
        self.assertEqual(score_data['auth']['stats']['wins'], 1)

        # Sign out
        out_res = self.client.post(logout_url)
        self.assertEqual(out_res.status_code, 200)
        self.assertFalse(out_res.json()['authenticated'])

        # Wrong password rejected
        bad_login = self.client.post(
            login_url,
            data=json.dumps({'username': 'VoidHero', 'password': 'wrong'}),
            content_type='application/json',
        )
        self.assertEqual(bad_login.status_code, 401)

        # Login succeeds (case-insensitive username) and preserves stats
        ok_login = self.client.post(
            login_url,
            data=json.dumps({'username': 'voidhero', 'password': 'secret123'}),
            content_type='application/json',
        )
        self.assertEqual(ok_login.status_code, 200)
        self.assertTrue(ok_login.json()['authenticated'])
        self.assertEqual(ok_login.json()['stats']['best_score'], 2400)

        me_res = self.client.get(me_url)
        self.assertEqual(me_res.status_code, 200)
        self.assertEqual(me_res.json()['username'], 'VoidHero')

    def test_index_renders_google_signin_controls(self):
        response = self.client.get(reverse('game:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'btn-bar-google')
        self.assertContains(response, 'btn-modal-google')

    @override_settings(GOOGLE_OAUTH_CLIENT_ID='', GOOGLE_OAUTH_CLIENT_SECRET='')
    def test_google_login_redirects_with_error_when_unconfigured(self):
        response = self.client.get(reverse('game:google_login'))
        self.assertEqual(response.status_code, 302)
        self.assertEqual(response['Location'], '/?auth_error=google_not_configured')

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID='google-client-123',
        GOOGLE_OAUTH_CLIENT_SECRET='google-secret-456',
    )
    def test_google_login_redirects_to_official_oauth_endpoint_with_pkce(self):
        response = self.client.get(reverse('game:google_login'))
        self.assertEqual(response.status_code, 302)

        parsed = urllib.parse.urlparse(response['Location'])
        self.assertEqual(parsed.scheme, 'https')
        self.assertEqual(parsed.netloc, 'accounts.google.com')
        self.assertEqual(parsed.path, '/o/oauth2/v2/auth')

        query = urllib.parse.parse_qs(parsed.query)
        self.assertEqual(query['client_id'], ['google-client-123'])
        self.assertEqual(query['response_type'], ['code'])
        self.assertEqual(query['scope'], ['openid email profile'])
        self.assertEqual(query['code_challenge_method'], ['S256'])
        self.assertEqual(query['prompt'], ['select_account'])
        self.assertTrue(query['state'][0])
        self.assertTrue(query['code_challenge'][0])

        session = self.client.session
        self.assertEqual(session['google_oauth_state'], query['state'][0])
        self.assertTrue(session['google_oauth_verifier'])

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID='google-client-123',
        GOOGLE_OAUTH_CLIENT_SECRET='google-secret-456',
    )
    def test_google_callback_rejects_cancelled_and_invalid_state(self):
        cancelled = self.client.get(reverse('game:google_callback'), {'error': 'access_denied'})
        self.assertEqual(cancelled.status_code, 302)
        self.assertEqual(cancelled['Location'], '/?auth_error=google_cancelled')

        self.client.get(reverse('game:google_login'))
        bad_state = self.client.get(
            reverse('game:google_callback'),
            {'state': 'wrong-state', 'code': 'abc'},
        )
        self.assertEqual(bad_state.status_code, 302)
        self.assertEqual(bad_state['Location'], '/?auth_error=google_state_invalid')
        self.assertFalse(self.client.get(reverse('game:auth_me_api')).json()['authenticated'])

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID='google-client-123',
        GOOGLE_OAUTH_CLIENT_SECRET='google-secret-456',
    )
    @patch('game.google_auth.fetch_google_userinfo')
    @patch('game.google_auth.exchange_code_for_tokens')
    def test_google_signup_and_returning_signin_flow(self, mock_exchange, mock_userinfo):
        mock_exchange.return_value = {
            'access_token': 'ya29.test-access-token',
            'id_token': _fake_id_token(
                {
                    'iss': 'https://accounts.google.com',
                    'aud': 'google-client-123',
                    'sub': 'google-sub-001',
                }
            ),
        }
        mock_userinfo.return_value = {
            'sub': 'google-sub-001',
            'email': 'surya@gmail.com',
            'email_verified': True,
            'name': 'Surya Pratap',
            'picture': 'https://lh3.googleusercontent.com/a/avatar1',
        }

        login_res = self.client.get(reverse('game:google_login'))
        state = urllib.parse.parse_qs(urllib.parse.urlparse(login_res['Location']).query)['state'][0]

        cb_res = self.client.get(reverse('game:google_callback'), {'state': state, 'code': 'auth-code-1'})
        self.assertEqual(cb_res.status_code, 302)
        self.assertEqual(cb_res['Location'], reverse('game:index'))

        me_data = self.client.get(reverse('game:auth_me_api')).json()
        self.assertTrue(me_data['authenticated'])
        self.assertEqual(me_data['username'], 'Surya_Pratap')
        self.assertEqual(me_data['email'], 'surya@gmail.com')
        self.assertEqual(me_data['auth_provider'], 'google')
        self.assertEqual(me_data['avatar_url'], 'https://lh3.googleusercontent.com/a/avatar1')
        self.assertTrue(me_data['google_oauth_enabled'])

        created_user = User.objects.get(username='Surya_Pratap')
        self.assertFalse(created_user.has_usable_password())
        self.assertEqual(GoogleAccount.objects.count(), 1)

        # Sign out and sign back in with updated Google profile; should reuse same user
        self.client.post(reverse('game:logout_api'))
        mock_userinfo.return_value = {
            'sub': 'google-sub-001',
            'email': 'surya@gmail.com',
            'email_verified': True,
            'name': 'Surya Updated',
            'picture': 'https://lh3.googleusercontent.com/a/avatar2',
        }
        login_res2 = self.client.get(reverse('game:google_login'))
        state2 = urllib.parse.parse_qs(urllib.parse.urlparse(login_res2['Location']).query)['state'][0]
        cb_res2 = self.client.get(reverse('game:google_callback'), {'state': state2, 'code': 'auth-code-2'})
        self.assertEqual(cb_res2.status_code, 302)
        self.assertEqual(cb_res2['Location'], reverse('game:index'))
        self.assertEqual(User.objects.count(), 1)

        me_data2 = self.client.get(reverse('game:auth_me_api')).json()
        self.assertEqual(me_data2['username'], 'Surya_Pratap')
        self.assertEqual(me_data2['avatar_url'], 'https://lh3.googleusercontent.com/a/avatar2')

    @override_settings(
        GOOGLE_OAUTH_CLIENT_ID='google-client-123',
        GOOGLE_OAUTH_CLIENT_SECRET='google-secret-456',
    )
    @patch('game.google_auth.fetch_google_userinfo')
    @patch('game.google_auth.exchange_code_for_tokens')
    def test_google_links_existing_user_by_verified_email_and_rejects_unverified(
        self, mock_exchange, mock_userinfo
    ):
        existing = User.objects.create_user(
            username='ExistingHero',
            email='hero@gmail.com',
            password='password123',
        )
        MatchResult.objects.create(user=existing, player_name='ExistingHero', score=4200, rank=1)

        mock_exchange.return_value = {'access_token': 'ya29.token'}
        mock_userinfo.return_value = {
            'sub': 'google-sub-existing',
            'email': 'HERO@gmail.com',
            'email_verified': False,
            'name': 'Hero',
        }

        login_res = self.client.get(reverse('game:google_login'))
        state = urllib.parse.parse_qs(urllib.parse.urlparse(login_res['Location']).query)['state'][0]
        unverified_cb = self.client.get(
            reverse('game:google_callback'),
            {'state': state, 'code': 'auth-code-bad'},
        )
        self.assertEqual(unverified_cb.status_code, 302)
        self.assertEqual(unverified_cb['Location'], '/?auth_error=google_unverified_email')
        self.assertFalse(GoogleAccount.objects.exists())

        # Now verified email links existing user and preserves stats
        mock_userinfo.return_value['email_verified'] = True
        login_res2 = self.client.get(reverse('game:google_login'))
        state2 = urllib.parse.parse_qs(urllib.parse.urlparse(login_res2['Location']).query)['state'][0]
        verified_cb = self.client.get(
            reverse('game:google_callback'),
            {'state': state2, 'code': 'auth-code-ok'},
        )
        self.assertEqual(verified_cb.status_code, 302)
        self.assertEqual(verified_cb['Location'], reverse('game:index'))

        me_data = self.client.get(reverse('game:auth_me_api')).json()
        self.assertTrue(me_data['authenticated'])
        self.assertEqual(me_data['username'], 'ExistingHero')
        self.assertEqual(me_data['stats']['best_score'], 4200)
        self.assertEqual(me_data['stats']['wins'], 1)

    def test_index_renders_multiplayer_controls(self):
        response = self.client.get(reverse('game:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'playtype-multiplayer')
        self.assertContains(response, 'btn-mp-create')
        self.assertContains(response, 'mp-join-code')

    def test_multiplayer_room_lifecycle_create_join_ready_start(self):
        create_res = self.client.post(
            reverse('game:mp_create_room_api'),
            data=json.dumps({
                'client_id': 'tab-host-1',
                'player_name': 'AlphaHost',
                'skin': 'cyan',
                'mode': 'blitz',
                'difficulty': 'hard',
                'map_id': 'cyberpunk',
                'fill_bots': True,
            }),
            content_type='application/json',
        )
        self.assertEqual(create_res.status_code, 201)
        room = create_res.json()['room']
        code = room['code']
        self.assertEqual(len(code), 6)
        self.assertEqual(room['host_id'], 'tab-host-1')
        self.assertEqual(room['status'], 'waiting')
        self.assertEqual(room['mode'], 'blitz')
        self.assertEqual(room['map_id'], 'cyberpunk')
        self.assertEqual(len(room['players']), 1)

        # Open rooms list shows the waiting room
        list_res = self.client.get(reverse('game:mp_rooms_api'))
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()['rooms']), 1)
        self.assertEqual(list_res.json()['rooms'][0]['code'], code)

        # Second player joins (even from same browser session using a different tab client_id)
        join_res = self.client.post(
            reverse('game:mp_join_room_api', kwargs={'code': code}),
            data=json.dumps({
                'client_id': 'tab-guest-2',
                'player_name': 'BetaGuest',
                'skin': 'magma',
            }),
            content_type='application/json',
        )
        self.assertEqual(join_res.status_code, 200)
        joined_room = join_res.json()['room']
        self.assertEqual(len(joined_room['players']), 2)

        # Non-host cannot start the match
        forbidden_start = self.client.post(
            reverse('game:mp_start_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'tab-guest-2'}),
            content_type='application/json',
        )
        self.assertEqual(forbidden_start.status_code, 403)

        # Guest toggles ready
        ready_res = self.client.post(
            reverse('game:mp_ready_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'tab-guest-2'}),
            content_type='application/json',
        )
        self.assertEqual(ready_res.status_code, 200)
        guest_state = next(p for p in ready_res.json()['room']['players'] if p['id'] == 'tab-guest-2')
        self.assertTrue(guest_state['ready'])

        # Host starts the match; room disappears from public waiting rooms list
        start_res = self.client.post(
            reverse('game:mp_start_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'tab-host-1'}),
            content_type='application/json',
        )
        self.assertEqual(start_res.status_code, 200)
        self.assertEqual(start_res.json()['room']['status'], 'playing')
        self.assertEqual(len(self.client.get(reverse('game:mp_rooms_api')).json()['rooms']), 0)

    def test_multiplayer_sync_eaten_delta_eliminations_bots_and_host_failover(self):
        code = self.client.post(
            reverse('game:mp_create_room_api'),
            data=json.dumps({
                'client_id': 'host-1',
                'player_name': 'HostPlayer',
                'skin': 'gold',
                'mode': 'classic',
                'fill_bots': True,
            }),
            content_type='application/json',
        ).json()['room']['code']

        self.client.post(
            reverse('game:mp_join_room_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'guest-2', 'player_name': 'GuestPlayer', 'skin': 'toxic'}),
            content_type='application/json',
        )
        self.client.post(
            reverse('game:mp_start_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'host-1'}),
            content_type='application/json',
        )

        # Host syncs position, eaten objects, elimination, and bots
        host_sync = self.client.post(
            reverse('game:mp_sync_api', kwargs={'code': code}),
            data=json.dumps({
                'client_id': 'host-1',
                'x': 1520.5,
                'y': 1680.25,
                'vx': 110,
                'vy': -45,
                'mass': 120,
                'radius': 44.0,
                'max_radius': 44.0,
                'score': 640,
                'objects_eaten': 18,
                'holes_eaten': 1,
                'alive': True,
                'is_titan': False,
                'newly_eaten_ids': [10, 11, 12],
                'eliminations': [{'target_id': 'guest-2'}],
                'bots': [
                    {'id': 'bot-0', 'name': 'CraterKing', 'skin': 'crimson', 'x': 800, 'y': 900, 'vx': 20, 'vy': 10, 'radius': 28, 'score': 150, 'alive': True, 'is_titan': False},
                ],
                'since_seq': 0,
            }),
            content_type='application/json',
        )
        self.assertEqual(host_sync.status_code, 200)
        host_room = host_sync.json()['room']
        self.assertEqual(len(host_room['bots']), 1)

        # Guest syncs with since_seq=0 and receives eaten_delta, elimination, and host's bot state
        guest_sync = self.client.post(
            reverse('game:mp_sync_api', kwargs={'code': code}),
            data=json.dumps({
                'client_id': 'guest-2',
                'x': 1100,
                'y': 1200,
                'vx': 0,
                'vy': 0,
                'mass': 10,
                'radius': 24,
                'max_radius': 24,
                'score': 50,
                'objects_eaten': 3,
                'holes_eaten': 0,
                'alive': True,
                'newly_eaten_ids': [25],
                'since_seq': 0,
            }),
            content_type='application/json',
        )
        self.assertEqual(guest_sync.status_code, 200)
        guest_room = guest_sync.json()['room']
        eaten_obj_ids = {ev['obj_id'] for ev in guest_room['eaten_delta']}
        self.assertTrue({10, 11, 12, 25}.issubset(eaten_obj_ids))
        self.assertEqual(guest_room['eliminations'][0]['target_id'], 'guest-2')
        self.assertEqual(guest_room['eliminations'][0]['killer_id'], 'host-1')
        self.assertEqual(guest_room['bots'][0]['name'], 'CraterKing')
        self.assertIn('bots_age_ms', guest_room)
        self.assertIn('age_ms', guest_room['players'][0])

        # Host leaves mid-match -> guest-2 is automatically promoted to host
        leave_res = self.client.post(
            reverse('game:mp_leave_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'host-1'}),
            content_type='application/json',
        )
        self.assertEqual(leave_res.status_code, 200)
        self.assertFalse(leave_res.json()['room_closed'])
        self.assertEqual(leave_res.json()['room']['host_id'], 'guest-2')

        # New host finishes match and restarts (rematch) with reset scores & new seed
        finish_res = self.client.post(
            reverse('game:mp_finish_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'guest-2'}),
            content_type='application/json',
        )
        self.assertEqual(finish_res.status_code, 200)
        self.assertEqual(finish_res.json()['room']['status'], 'finished')

        rematch_res = self.client.post(
            reverse('game:mp_start_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'guest-2'}),
            content_type='application/json',
        )
        self.assertEqual(rematch_res.status_code, 200)
        rematch_room = rematch_res.json()['room']
        self.assertEqual(rematch_room['status'], 'playing')
        self.assertEqual(rematch_room['players'][0]['score'], 0)

    def test_multiplayer_validation_errors(self):
        bad_join = self.client.post(
            reverse('game:mp_join_room_api', kwargs={'code': 'NOPE99'}),
            data=json.dumps({'client_id': 'guest-x', 'player_name': 'Guest'}),
            content_type='application/json',
        )
        self.assertEqual(bad_join.status_code, 404)

        bad_client = self.client.post(
            reverse('game:mp_create_room_api'),
            data=json.dumps({'client_id': 'ab', 'player_name': 'Guest'}),
            content_type='application/json',
        )
        self.assertEqual(bad_client.status_code, 400)

    def test_index_renders_skin_changer_and_expanded_skins(self):
        response = self.client.get(reverse('game:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'skin-modal-overlay')
        self.assertContains(response, 'graphics-modal-overlay')
        self.assertContains(response, 'btn-hud-skin')
        self.assertContains(response, 'btn-hud-graphics')
        self.assertContains(response, 'btn-open-skin-changer')
        self.assertContains(response, 'RGB Prism')
        self.assertContains(response, 'Custom Forge')

    def test_submit_score_accepts_new_and_custom_skins(self):
        url = reverse('game:submit_score_api')
        for skin_id in ('prism', 'cyber', 'custom'):
            res = self.client.post(
                url,
                data=json.dumps({
                    'player_name': f'Tester_{skin_id}',
                    'skin': skin_id,
                    'mode': 'classic',
                    'difficulty': 'normal',
                    'score': 420,
                    'objects_eaten': 15,
                    'holes_eaten': 0,
                    'max_radius': 34.0,
                    'rank': 1,
                    'duration_seconds': 120,
                }),
                content_type='application/json',
            )
            self.assertEqual(res.status_code, 201)
            self.assertEqual(res.json()['saved']['skin'], skin_id)

    def test_multiplayer_live_skin_changer_and_custom_sanitization(self):
        create_res = self.client.post(
            reverse('game:mp_create_room_api'),
            data=json.dumps({
                'client_id': 'skin-host-1',
                'player_name': 'SkinHost',
                'skin': 'prism',
                'mode': 'classic',
                'difficulty': 'normal',
                'map_id': 'metro',
            }),
            content_type='application/json',
        )
        self.assertEqual(create_res.status_code, 201)
        code = create_res.json()['room']['code']
        self.assertEqual(create_res.json()['room']['players'][0]['skin'], 'prism')

        # Update skin in waiting room to custom (invalid hex should sanitize cleanly)
        ready_res = self.client.post(
            reverse('game:mp_ready_api', kwargs={'code': code}),
            data=json.dumps({
                'client_id': 'skin-host-1',
                'ready': True,
                'skin': 'custom',
                'custom_skin': {
                    'ring': '#ff00aa',
                    'inner': 'not-a-color',
                    'pit': '#112233',
                    'style': 'double',
                },
            }),
            content_type='application/json',
        )
        self.assertEqual(ready_res.status_code, 200)
        player = ready_res.json()['room']['players'][0]
        self.assertEqual(player['skin'], 'custom')
        self.assertEqual(player['custom_skin']['ring'], '#ff00aa')
        self.assertEqual(player['custom_skin']['inner'], '#f472b6')
        self.assertEqual(player['custom_skin']['pit'], '#112233')
        self.assertEqual(player['custom_skin']['style'], 'double')

        # Start match and change skin live mid-match via sync
        start_res = self.client.post(
            reverse('game:mp_start_api', kwargs={'code': code}),
            data=json.dumps({'client_id': 'skin-host-1'}),
            content_type='application/json',
        )
        self.assertEqual(start_res.status_code, 200)

        sync_res = self.client.post(
            reverse('game:mp_sync_api', kwargs={'code': code}),
            data=json.dumps({
                'client_id': 'skin-host-1',
                'skin': 'cyber',
                'x': 1200,
                'y': 1200,
                'since_seq': 0,
            }),
            content_type='application/json',
        )
        self.assertEqual(sync_res.status_code, 200)
        synced_player = sync_res.json()['room']['players'][0]
        self.assertEqual(synced_player['skin'], 'cyber')
        self.assertIsNone(synced_player['custom_skin'])

    def test_unlock_challenges_ranks_streaks_holiday_and_secret_mastery(self):
        # 1. Start with only starter skins unlocked (12 starter/custom skins)
        base = evaluate_skin_progress(None)
        self.assertEqual(base['unlocked_count'], 12)
        self.assertEqual(base['rank']['id'], 'bronze')
        self.assertFalse(base['skins']['rat']['unlocked'])
        self.assertFalse(base['skins']['hole_in_one']['unlocked'])

        # 2. Classic eating + pacifist + score + police stations + kills
        day1 = date(2026, 12, 1)
        prog, unlocked = apply_match_to_stats(
            None,
            {
                'mode': 'classic',
                'map_id': 'metro',
                'skin': 'cyan',
                'score': 2500,
                'holes_eaten': 0,
                'rank': 1,
                'is_win': True,
                'buildings_eaten': 80,
                'cars_eaten': 55,
                'humans_eaten': 0,
                'police_eaten': 16,
                'tombstones_eaten': 105,
                'animals_eaten': 0,
                'ate_all_police_stations': True,
                'reached_max_size': True,
            },
            today=day1,
        )
        for expected in ('rat', 'teeth', 'whale', 'skull', 'red_hood', 'godzilla', 'cauldron', 'cloud_rainbow', 'doge', 'venom'):
            self.assertIn(expected, unlocked)

        # 3. 2-day streak unlocks Heart; 7-day streak unlocks Fidget Spinner
        prog, unlocked2 = apply_match_to_stats(
            prog['stats'],
            {'mode': 'blitz', 'map_id': 'cyberpunk', 'skin': 'magma', 'score': 1500, 'holes_eaten': 10, 'rank': 1, 'is_win': True, 'max_kill_streak': 10, 'androids_eaten': 50, 'killed_venom': True},
            today=day1 + timedelta(days=1),
        )
        for expected in ('heart', 'squirrel', 'zombie', 'terminator', 'spiderman', 'gangnam'):
            self.assertIn(expected, unlocked2)

        stats = prog['stats']
        for d in range(2, 7):
            prog, last_unlocked = apply_match_to_stats(stats, {'mode': 'classic', 'score': 500}, today=day1 + timedelta(days=d))
            stats = prog['stats']
        self.assertTrue(prog['skins']['fidget']['unlocked'])

        # 4. Holiday + Rank + Completionist Secret Skin ("One For Hole, Hole In One")
        full_stats = {
            **stats,
            'rank_xp': 40000,
            'games_played': 500,
            'total_wins': 25,
            'classic_best_score': 120000,
            'classic_max_buildings': 90,
            'classic_cars_eaten': 100,
            'classic_humans_eaten': 150,
            'classic_police_eaten': 25,
            'dockyard_ships_eaten': 60,
            'total_tombstones_eaten': 250,
            'cyber_androids_eaten': 60,
            'ate_all_police_stations': 1,
            'total_animals_eaten': 20,
            'classic_max_kills': 12,
            'blitz_max_kills': 12,
            'best_kill_streak': 12,
            'classic_holes_eaten': 550,
            'classic_pacifist_wins': 1,
            'classic_max_size_count': 3,
            'classic_no_animal_wins': 1,
            'no_human_wins': 1,
            'killed_venom_and_won': 1,
            'cyberpunk_wins': 1,
            'total_ghosts_eaten': 55,
            'total_zombies_eaten': 80,
            'total_pumpkins_eaten': 125,
            'max_daily_streak': 7,
            'max_games_single_day': 27,
            'skins_played': list(STANDARD_SKIN_IDS),
        }
        final_eval = evaluate_skin_progress(full_stats)
        self.assertEqual(final_eval['rank']['id'], 'zen')
        self.assertTrue(final_eval['skins']['lagoon']['unlocked'])
        self.assertTrue(final_eval['skins']['frankenstein']['unlocked'])
        self.assertTrue(final_eval['skins']['dracula']['unlocked'])
        self.assertTrue(final_eval['skins']['unicorn']['unlocked'])
        self.assertTrue(final_eval['skins']['pennywise']['unlocked'])
        self.assertTrue(final_eval['skins']['sumo']['unlocked'])
        self.assertTrue(final_eval['skins']['hole_in_one']['unlocked'])

    def test_skin_progress_api_authenticated_and_guest(self):
        # Guest evaluation (stateless)
        guest_res = self.client.post(
            reverse('game:skin_progress_api'),
            data=json.dumps({
                'match': {
                    'mode': 'classic',
                    'map_id': 'metro',
                    'skin': 'cyan',
                    'score': 1200,
                    'holes_eaten': 0,
                    'rank': 1,
                    'is_win': True,
                },
            }),
            content_type='application/json',
        )
        self.assertEqual(guest_res.status_code, 200)
        self.assertIn('cauldron', guest_res.json()['newly_unlocked'])

        # Authenticated user persistence in PlayerSkinProgress
        user = User.objects.create_user(username='SkinMaster', password='password123')
        self.client.force_login(user)

        post_res = self.client.post(
            reverse('game:skin_progress_api'),
            data=json.dumps({
                'match': {
                    'mode': 'classic',
                    'map_id': 'dockyard',
                    'skin': 'cyan',
                    'score': 2400,
                    'ships_eaten': 52,
                    'ghosts_eaten': 50,
                    'rank': 1,
                    'is_win': True,
                },
            }),
            content_type='application/json',
        )
        self.assertEqual(post_res.status_code, 200)
        data = post_res.json()
        self.assertIn('pirate', data['newly_unlocked'])
        self.assertIn('lagoon', data['newly_unlocked'])
        self.assertTrue(PlayerSkinProgress.objects.filter(user=user).exists())

        get_res = self.client.get(reverse('game:skin_progress_api'))
        self.assertEqual(get_res.status_code, 200)
        self.assertTrue(get_res.json()['progress']['skins']['pirate']['unlocked'])
        self.assertTrue(get_res.json()['progress']['skins']['lagoon']['unlocked'])

    def test_seo_metadata_robots_sitemap_and_manifest(self):
        with override_settings(GOOGLE_SITE_VERIFICATION='test-verify-token'):
            index_res = self.client.get(reverse('game:index'))
        self.assertEqual(index_res.status_code, 200)
        self.assertContains(index_res, '<title>WHOLE.IO</title>')
        self.assertContains(index_res, 'wholeio')
        self.assertContains(index_res, '"alternateName": ["Wholeio", "Whole.io", "Whole IO"]')
        self.assertContains(index_res, '<meta name="google-site-verification" content="test-verify-token">')
        self.assertContains(index_res, '<meta name="description"')
        self.assertContains(index_res, '<link rel="canonical"')
        self.assertContains(index_res, '<meta property="og:title" content="WHOLE.IO">')
        self.assertContains(index_res, '<meta name="twitter:card" content="summary_large_image">')
        self.assertContains(index_res, 'application/ld+json')
        self.assertContains(index_res, '"@type": "VideoGame"')
        self.assertContains(index_res, 'og-banner.svg')

        robots_res = self.client.get(reverse('game:robots_txt'))
        self.assertEqual(robots_res.status_code, 200)
        self.assertIn('text/plain', robots_res['Content-Type'])
        self.assertContains(robots_res, 'Allow: /')
        self.assertContains(robots_res, 'Disallow: /api/')
        self.assertContains(robots_res, 'Sitemap:')

        sitemap_res = self.client.get(reverse('game:sitemap_xml'))
        self.assertEqual(sitemap_res.status_code, 200)
        self.assertIn('application/xml', sitemap_res['Content-Type'])
        self.assertContains(sitemap_res, '<urlset')
        self.assertContains(sitemap_res, '<loc>')

        manifest_res = self.client.get(reverse('game:manifest_json'))
        self.assertEqual(manifest_res.status_code, 200)
        self.assertIn('application/manifest+json', manifest_res['Content-Type'])
        self.assertEqual(manifest_res.json()['name'], 'WHOLE.IO')
