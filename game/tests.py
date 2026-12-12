import json

from django.test import Client, TestCase
from django.urls import reverse

from .models import MatchResult


class HoleGameTests(TestCase):
    def setUp(self):
        self.client = Client()

    def test_index_view_renders_and_sets_csrf_cookie(self):
        response = self.client.get(reverse('game:index'))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, 'WHOLE.IO')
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
