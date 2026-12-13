import json
import re
import secrets

from django.conf import settings
from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db.models import Avg, Count, Max
from django.http import HttpResponse, JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import redirect, render
from django.templatetags.static import static
from django.urls import reverse
from django.utils.html import escape
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .google_auth import (
    GoogleAuthError,
    authenticate_google_callback,
    build_google_authorize_url,
    build_pkce_pair,
    is_google_oauth_configured,
)
from .models import GoogleAccount, MatchResult, PlayerSkinProgress
from .multiplayer import MultiplayerError, room_manager
from .skins import (
    RANKS,
    SKIN_CATEGORIES,
    SKINS_CATALOG,
    VALID_SKINS,
    apply_match_to_stats,
    evaluate_skin_progress,
)

User = get_user_model()
USERNAME_PATTERN = re.compile(r'^[A-Za-z0-9_.-]{3,24}$')

VALID_MODES = {choice[0] for choice in MatchResult.MODE_CHOICES}
VALID_DIFFICULTIES = {choice[0] for choice in MatchResult.DIFFICULTY_CHOICES}

DIFFICULTIES_METADATA = [
    {
        'id': 'easy',
        'name': 'Easy',
        'desc': '6 slower bots • Chill pace • 0.8x score',
        'botCount': 6,
        'botSpeedMult': 0.78,
        'playerSpeedMult': 1.08,
        'botStartMassMin': 0,
        'botStartMassMax': 0,
        'aiReactMin': 0.45,
        'chaseRange': 200,
        'fleeRange': 220,
        'botRespawnSec': 2.8,
        'playerKeepMass': 0.75,
        'minObjects': 1100,
        'scoreMult': 0.8,
    },
    {
        'id': 'normal',
        'name': 'Normal',
        'desc': '8 balanced bots • Standard pace • 1.0x score',
        'botCount': 8,
        'botSpeedMult': 1.0,
        'playerSpeedMult': 1.0,
        'botStartMassMin': 0,
        'botStartMassMax': 0,
        'aiReactMin': 0.26,
        'chaseRange': 340,
        'fleeRange': 260,
        'botRespawnSec': 2.2,
        'playerKeepMass': 0.65,
        'minObjects': 980,
        'scoreMult': 1.0,
    },
    {
        'id': 'hard',
        'name': 'Hard',
        'desc': '10 smart fast bots • Head-start rivals • 1.35x score',
        'botCount': 10,
        'botSpeedMult': 1.15,
        'playerSpeedMult': 0.98,
        'botStartMassMin': 35,
        'botStartMassMax': 95,
        'aiReactMin': 0.15,
        'chaseRange': 480,
        'fleeRange': 310,
        'botRespawnSec': 1.8,
        'playerKeepMass': 0.58,
        'minObjects': 920,
        'scoreMult': 1.35,
    },
    {
        'id': 'extreme',
        'name': 'Extreme',
        'desc': '12 ruthless hunters • Apex predators • 1.8x score',
        'botCount': 12,
        'botSpeedMult': 1.28,
        'playerSpeedMult': 0.96,
        'botStartMassMin': 85,
        'botStartMassMax': 240,
        'aiReactMin': 0.10,
        'chaseRange': 620,
        'fleeRange': 340,
        'botRespawnSec': 1.4,
        'playerKeepMass': 0.50,
        'minObjects': 880,
        'scoreMult': 1.8,
    },
]

SKINS_METADATA = SKINS_CATALOG

ARENA_MAPS_METADATA = [
    {
        'id': 'metro',
        'name': 'Classic Metro',
        'short': 'Metro',
        'icon': '🏙️',
        'desc': 'Balanced city grid • Central park & Clock Tower • Outer skyscrapers',
        'speedMult': 1.0,
        'propBoost': 1.0,
    },
    {
        'id': 'cyberpunk',
        'name': 'Cyberpunk Neon',
        'short': 'Cyber',
        'icon': '🌆',
        'desc': 'High-contrast neon night • Hovering drones & Holo-Core Spire',
        'speedMult': 1.04,
        'propBoost': 1.05,
    },
    {
        'id': 'desert',
        'name': 'Desert Oasis',
        'short': 'Desert',
        'icon': '🏜️',
        'desc': 'Open dunes (+18% speed) • Palm oases & Great Golden Pyramid',
        'speedMult': 1.18,
        'propBoost': 0.92,
    },
    {
        'id': 'medieval',
        'name': 'Medieval Castle',
        'short': 'Castle',
        'icon': '🏰',
        'desc': 'Ultra-dense village stalls & carts • Central Royal Castle Keep',
        'speedMult': 0.98,
        'propBoost': 1.38,
    },
    {
        'id': 'dockyard',
        'name': 'Industrial Dockyard',
        'short': 'Docks',
        'icon': '🚢',
        'desc': 'Stacked containers trigger chain-reaction collapses • Mega Gantry Crane',
        'speedMult': 1.02,
        'propBoost': 1.12,
    },
]


def _leaderboard_payload(mode: str | None = None, difficulty: str | None = None, limit: int = 10) -> dict:
    queryset = MatchResult.objects.all()
    if mode and mode in VALID_MODES:
        queryset = queryset.filter(mode=mode)
    if difficulty and difficulty in VALID_DIFFICULTIES:
        queryset = queryset.filter(difficulty=difficulty)

    top_entries = [entry.to_dict() for entry in queryset[:limit]]
    aggregates = queryset.aggregate(
        total_matches=Count('id'),
        high_score=Max('score'),
        avg_score=Avg('score'),
    )
    return {
        'entries': top_entries,
        'stats': {
            'total_matches': aggregates['total_matches'] or 0,
            'high_score': aggregates['high_score'] or 0,
            'avg_score': round(aggregates['avg_score'] or 0),
        },
    }


def _parse_non_negative_int(value, default: int = 0, maximum: int = 10_000_000) -> int | None:
    if value is None:
        return default
    if isinstance(value, bool):
        return None
    try:
        parsed = int(value)
    except (TypeError, ValueError):
        return None
    if parsed < 0 or parsed > maximum:
        return None
    return parsed


def _parse_json_body(request):
    try:
        payload = json.loads(request.body.decode('utf-8'))
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None
    return payload if isinstance(payload, dict) else None


def _auth_payload(request) -> dict:
    """Return current authenticated user state and personal match statistics."""
    google_oauth_enabled = is_google_oauth_configured()
    if not request.user.is_authenticated:
        return {
            'authenticated': False,
            'username': None,
            'email': '',
            'auth_provider': None,
            'avatar_url': '',
            'google_oauth_enabled': google_oauth_enabled,
            'stats': None,
        }

    qs = MatchResult.objects.filter(user=request.user)
    agg = qs.aggregate(
        matches=Count('id'),
        best_score=Max('score'),
    )
    wins = qs.filter(rank=1).count()
    google_account = GoogleAccount.objects.filter(user=request.user).first()
    progress_obj = PlayerSkinProgress.objects.filter(user=request.user).first()
    return {
        'authenticated': True,
        'username': request.user.username,
        'email': request.user.email or '',
        'auth_provider': 'google' if google_account else 'local',
        'avatar_url': google_account.avatar_url if google_account else '',
        'google_oauth_enabled': google_oauth_enabled,
        'stats': {
            'matches': agg['matches'] or 0,
            'best_score': agg['best_score'] or 0,
            'wins': wins,
        },
        'skin_progress': evaluate_skin_progress(progress_obj.stats if progress_obj else None),
    }


@ensure_csrf_cookie
@require_GET
def index(request):
    """Serve the Whole.io game interface."""
    initial_auth = _auth_payload(request)
    initial_skin_progress = initial_auth.get('skin_progress') or evaluate_skin_progress(None)
    canonical_url = request.build_absolute_uri(reverse('game:index'))
    og_image_url = request.build_absolute_uri(static('game/img/og-banner.svg'))
    return render(
        request,
        'game/index.html',
        {
            'skins': SKINS_METADATA,
            'skin_categories': SKIN_CATEGORIES,
            'ranks': RANKS,
            'modes': MatchResult.MODE_CHOICES,
            'difficulties': DIFFICULTIES_METADATA,
            'arena_maps': ARENA_MAPS_METADATA,
            'initial_leaderboard': _leaderboard_payload(
                mode=MatchResult.MODE_CLASSIC,
                difficulty=MatchResult.DIFFICULTY_NORMAL,
            ),
            'initial_auth': initial_auth,
            'initial_skin_progress': initial_skin_progress,
            'canonical_url': canonical_url,
            'og_image_url': og_image_url,
            'google_site_verification': getattr(settings, 'GOOGLE_SITE_VERIFICATION', ''),
        },
    )


@require_GET
def robots_txt(request):
    """Serve crawler directives and sitemap location for search engines."""
    sitemap_url = request.build_absolute_uri(reverse('game:sitemap_xml'))
    lines = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin/',
        'Disallow: /api/',
        'Disallow: /auth/',
        f'Sitemap: {sitemap_url}',
    ]
    return HttpResponse('\n'.join(lines) + '\n', content_type='text/plain; charset=utf-8')


@require_GET
def sitemap_xml(request):
    """Serve XML sitemap for search engine indexing."""
    home_url = escape(request.build_absolute_uri(reverse('game:index')))
    xml = (
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        '  <url>\n'
        f'    <loc>{home_url}</loc>\n'
        '    <changefreq>weekly</changefreq>\n'
        '    <priority>1.0</priority>\n'
        '  </url>\n'
        '</urlset>\n'
    )
    return HttpResponse(xml, content_type='application/xml; charset=utf-8')


@require_GET
def manifest_json(request):
    """Serve Web App Manifest for installability and mobile SEO."""
    payload = {
        'name': 'WHOLE.IO',
        'short_name': 'WHOLE.IO',
        'description': 'Devour the 3D city and outgrow every rival in Solo or Online Multiplayer.',
        'start_url': reverse('game:index'),
        'display': 'fullscreen',
        'background_color': '#020617',
        'theme_color': '#020617',
        'icons': [
            {
                'src': static('game/img/favicon.svg'),
                'sizes': 'any',
                'type': 'image/svg+xml',
                'purpose': 'any maskable',
            },
        ],
    }
    return JsonResponse(payload, content_type='application/manifest+json; charset=utf-8')


@ensure_csrf_cookie
@require_GET
def auth_me_api(request):
    """Return the signed-in user profile and stats."""
    return JsonResponse(_auth_payload(request))


@require_POST
def signup_api(request):
    """Create a new user account and sign them in."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    username = str(payload.get('username', '')).strip()
    password = str(payload.get('password', ''))
    password_confirm = payload.get('password_confirm')
    email = str(payload.get('email', '')).strip()[:254]

    if not USERNAME_PATTERN.match(username):
        return JsonResponse(
            {'error': 'Username must be 3–24 characters using letters, numbers, _, -, or .'},
            status=400,
        )
    if len(password) < 6:
        return JsonResponse({'error': 'Password must be at least 6 characters.'}, status=400)
    if password_confirm is not None and password != str(password_confirm):
        return JsonResponse({'error': 'Passwords do not match.'}, status=400)
    if User.objects.filter(username__iexact=username).exists():
        return JsonResponse({'error': 'That username is already taken.'}, status=409)

    user = User.objects.create_user(username=username, email=email, password=password)
    login(request, user)
    get_token(request)
    return JsonResponse(_auth_payload(request), status=201)


@require_POST
def login_api(request):
    """Authenticate an existing user and start a session."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    username = str(payload.get('username', '')).strip()
    password = str(payload.get('password', ''))
    if not username or not password:
        return JsonResponse({'error': 'Username and password are required.'}, status=400)

    user = authenticate(request, username=username, password=password)
    if user is None:
        matched_user = User.objects.filter(username__iexact=username).first()
        if matched_user is not None:
            user = authenticate(request, username=matched_user.username, password=password)

    if user is None:
        return JsonResponse({'error': 'Invalid username or password.'}, status=401)

    login(request, user)
    get_token(request)
    return JsonResponse(_auth_payload(request))


@require_POST
def logout_api(request):
    """Sign out the current user."""
    logout(request)
    get_token(request)
    return JsonResponse(_auth_payload(request))


def _redirect_auth_error(error_code: str):
    return redirect(f"{reverse('game:index')}?auth_error={error_code}")


@require_GET
def google_login_view(request):
    """Redirect the user to Google's official OAuth 2.0 consent screen."""
    if not is_google_oauth_configured():
        return _redirect_auth_error('google_not_configured')

    state = secrets.token_urlsafe(32)
    code_verifier, code_challenge = build_pkce_pair()
    request.session['google_oauth_state'] = state
    request.session['google_oauth_verifier'] = code_verifier
    return redirect(build_google_authorize_url(request, state=state, code_challenge=code_challenge))


@require_GET
def google_callback_view(request):
    """Handle Google's OAuth 2.0 callback, verify identity, and sign the user in."""
    if not is_google_oauth_configured():
        return _redirect_auth_error('google_not_configured')

    oauth_error = request.GET.get('error', '').strip()
    if oauth_error:
        error_code = 'google_cancelled' if oauth_error == 'access_denied' else 'google_failed'
        return _redirect_auth_error(error_code)

    expected_state = request.session.pop('google_oauth_state', None)
    code_verifier = request.session.pop('google_oauth_verifier', None)
    received_state = request.GET.get('state', '')
    if (
        not expected_state
        or not code_verifier
        or not received_state
        or not secrets.compare_digest(str(expected_state), str(received_state))
    ):
        return _redirect_auth_error('google_state_invalid')

    code = request.GET.get('code', '').strip()
    if not code:
        return _redirect_auth_error('google_failed')

    try:
        user = authenticate_google_callback(request, code=code, code_verifier=code_verifier)
    except GoogleAuthError as exc:
        return _redirect_auth_error(exc.error_code)

    login(request, user, backend='django.contrib.auth.backends.ModelBackend')
    get_token(request)
    return redirect(reverse('game:index'))


@require_GET
def leaderboard_api(request):
    """Return top scores and aggregate statistics for a game mode and difficulty."""
    mode = request.GET.get('mode', '').strip()
    if mode and mode not in VALID_MODES:
        return JsonResponse({'error': 'Invalid game mode.'}, status=400)

    difficulty = request.GET.get('difficulty', '').strip()
    if difficulty and difficulty not in VALID_DIFFICULTIES:
        return JsonResponse({'error': 'Invalid difficulty level.'}, status=400)

    try:
        limit = int(request.GET.get('limit', 10))
    except ValueError:
        limit = 10
    limit = max(1, min(limit, 50))

    return JsonResponse(_leaderboard_payload(mode=mode or None, difficulty=difficulty or None, limit=limit))


@require_POST
def submit_score_api(request):
    """Persist a finished match score and return the updated leaderboard."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    user = request.user if request.user.is_authenticated else None
    player_name = user.username[:24] if user else (str(payload.get('player_name', '')).strip()[:24] or 'Void Walker')
    mode = str(payload.get('mode', MatchResult.MODE_CLASSIC)).strip()
    if mode not in VALID_MODES:
        return JsonResponse({'error': 'Invalid game mode.'}, status=400)

    difficulty = str(payload.get('difficulty', MatchResult.DIFFICULTY_NORMAL)).strip()
    if difficulty not in VALID_DIFFICULTIES:
        return JsonResponse({'error': 'Invalid difficulty level.'}, status=400)

    skin = str(payload.get('skin', 'cyan')).strip()
    if skin not in VALID_SKINS:
        skin = 'cyan'

    score = _parse_non_negative_int(payload.get('score'))
    objects_eaten = _parse_non_negative_int(payload.get('objects_eaten'), default=0)
    holes_eaten = _parse_non_negative_int(payload.get('holes_eaten'), default=0, maximum=1000)
    duration_seconds = _parse_non_negative_int(payload.get('duration_seconds'), default=120, maximum=86400)
    rank = _parse_non_negative_int(payload.get('rank'), default=1, maximum=100)

    try:
        max_radius = float(payload.get('max_radius', 24.0))
    except (TypeError, ValueError):
        max_radius = None

    if None in (score, objects_eaten, holes_eaten, duration_seconds, rank) or max_radius is None or max_radius < 1:
        return JsonResponse({'error': 'Invalid numeric match statistics.'}, status=400)

    result = MatchResult.objects.create(
        user=user,
        player_name=player_name,
        skin=skin,
        mode=mode,
        difficulty=difficulty,
        score=score,
        objects_eaten=objects_eaten,
        holes_eaten=holes_eaten,
        max_radius=min(max_radius, 2000.0),
        rank=max(1, rank),
        duration_seconds=duration_seconds,
    )

    better_scores = MatchResult.objects.filter(
        mode=mode,
        difficulty=difficulty,
        score__gt=result.score,
    ).count()
    global_rank = better_scores + 1

    return JsonResponse(
        {
            'saved': result.to_dict(),
            'global_rank': global_rank,
            'leaderboard': _leaderboard_payload(mode=mode, difficulty=difficulty),
            'auth': _auth_payload(request),
        },
        status=201,
    )


def _resolve_multiplayer_name(request, payload: dict) -> str:
    if request.user.is_authenticated:
        return request.user.username[:24]
    return str(payload.get('player_name', '')).strip()[:24] or 'Void Walker'


@require_GET
def multiplayer_rooms_api(request):
    """List open multiplayer rooms currently waiting for players."""
    return JsonResponse({'rooms': room_manager.list_public_rooms()})


@require_POST
def multiplayer_create_room_api(request):
    """Create a new multiplayer room and add the creator as host."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        room = room_manager.create_room(
            client_id=str(payload.get('client_id', '')),
            player_name=_resolve_multiplayer_name(request, payload),
            skin=str(payload.get('skin', 'cyan')),
            custom_skin=payload.get('custom_skin'),
            mode=str(payload.get('mode', MatchResult.MODE_CLASSIC)),
            difficulty=str(payload.get('difficulty', MatchResult.DIFFICULTY_NORMAL)),
            map_id=str(payload.get('map_id', 'metro')),
            fill_bots=bool(payload.get('fill_bots', True)),
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room}, status=201)


@require_POST
def multiplayer_join_room_api(request, code: str):
    """Join an existing multiplayer room by room code."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        room = room_manager.join_room(
            code=code,
            client_id=str(payload.get('client_id', '')),
            player_name=_resolve_multiplayer_name(request, payload),
            skin=str(payload.get('skin', 'cyan')),
            custom_skin=payload.get('custom_skin'),
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})


@require_GET
def multiplayer_room_detail_api(request, code: str):
    """Return current room state for lobby polling."""
    client_id = request.GET.get('client_id', '').strip() or None
    try:
        since_seq = int(request.GET.get('since_seq', 0))
    except ValueError:
        since_seq = 0
    try:
        room = room_manager.get_room(code=code, client_id=client_id, since_seq=since_seq)
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})


@require_POST
def multiplayer_ready_api(request, code: str):
    """Toggle or set a player's ready state inside a room."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    ready_val = payload.get('ready') if 'ready' in payload else None
    skin_val = str(payload['skin']) if 'skin' in payload and isinstance(payload.get('skin'), str) else None
    custom_skin_val = payload.get('custom_skin')
    try:
        room = room_manager.toggle_ready(
            code=code,
            client_id=str(payload.get('client_id', '')),
            ready=ready_val,
            skin=skin_val,
            custom_skin=custom_skin_val,
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})


@require_POST
def multiplayer_start_api(request, code: str):
    """Start or restart the multiplayer match (host only)."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        room = room_manager.start_room(
            code=code,
            client_id=str(payload.get('client_id', '')),
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})


@require_POST
def multiplayer_finish_api(request, code: str):
    """Mark a multiplayer match as finished."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        room = room_manager.finish_room(
            code=code,
            client_id=str(payload.get('client_id', '')),
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})


@require_POST
def multiplayer_leave_api(request, code: str):
    """Remove a player from a multiplayer room."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        result = room_manager.leave_room(
            code=code,
            client_id=str(payload.get('client_id', '')),
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse(result)


@require_POST
def multiplayer_sync_api(request, code: str):
    """Synchronize live player physics, eaten objects, and eliminations in a room."""
    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    try:
        room = room_manager.sync_player_state(
            code=code,
            client_id=str(payload.get('client_id', '')),
            payload=payload,
        )
    except MultiplayerError as exc:
        return JsonResponse({'error': exc.message}, status=exc.status)
    return JsonResponse({'room': room})


def skin_progress_api(request):
    """Return or update Hole.io skin unlock progress, ranks, and streaks."""
    if request.method == 'GET':
        if request.user.is_authenticated:
            prog = PlayerSkinProgress.objects.filter(user=request.user).first()
            return JsonResponse({'progress': evaluate_skin_progress(prog.stats if prog else None)})
        return JsonResponse({'progress': evaluate_skin_progress(None)})

    if request.method != 'POST':
        return JsonResponse({'error': 'Method not allowed.'}, status=405)

    payload = _parse_json_body(request)
    if payload is None:
        return JsonResponse({'error': 'Invalid JSON payload.'}, status=400)

    match_data = payload.get('match') if isinstance(payload.get('match'), dict) else payload

    if request.user.is_authenticated:
        prog_obj, _ = PlayerSkinProgress.objects.get_or_create(user=request.user)
        new_eval, newly_unlocked = apply_match_to_stats(prog_obj.stats, match_data)
        prog_obj.stats = new_eval['stats']
        prog_obj.save(update_fields=['stats', 'updated_at'])
        return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})

    base_stats = payload.get('current_stats') if isinstance(payload.get('current_stats'), dict) else None
    new_eval, newly_unlocked = apply_match_to_stats(base_stats, match_data)
    return JsonResponse({'progress': new_eval, 'newly_unlocked': newly_unlocked})
