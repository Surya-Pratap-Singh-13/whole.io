import json
import re

from django.contrib.auth import authenticate, get_user_model, login, logout
from django.db.models import Avg, Count, Max
from django.http import JsonResponse
from django.middleware.csrf import get_token
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_POST

from .models import MatchResult

User = get_user_model()
USERNAME_PATTERN = re.compile(r'^[A-Za-z0-9_.-]{3,24}$')

VALID_MODES = {choice[0] for choice in MatchResult.MODE_CHOICES}
VALID_DIFFICULTIES = {choice[0] for choice in MatchResult.DIFFICULTY_CHOICES}
VALID_SKINS = {choice[0] for choice in MatchResult.SKIN_CHOICES}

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
        'minObjects': 650,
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
        'minObjects': 560,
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
        'minObjects': 540,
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
        'minObjects': 520,
        'scoreMult': 1.8,
    },
]

SKINS_METADATA = [
    {'id': 'cyan', 'name': 'Neon Cyan', 'ring': '#22d3ee', 'glow': '#06b6d4'},
    {'id': 'magma', 'name': 'Magma Core', 'ring': '#fb923c', 'glow': '#ea580c'},
    {'id': 'toxic', 'name': 'Toxic Lime', 'ring': '#a3e635', 'glow': '#65a30d'},
    {'id': 'gold', 'name': 'Royal Gold', 'ring': '#facc15', 'glow': '#ca8a04'},
    {'id': 'galaxy', 'name': 'Cosmic Violet', 'ring': '#c084fc', 'glow': '#9333ea'},
    {'id': 'crimson', 'name': 'Crimson Edge', 'ring': '#fb7185', 'glow': '#e11d48'},
]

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
    if not request.user.is_authenticated:
        return {
            'authenticated': False,
            'username': None,
            'email': '',
            'stats': None,
        }

    qs = MatchResult.objects.filter(user=request.user)
    agg = qs.aggregate(
        matches=Count('id'),
        best_score=Max('score'),
    )
    wins = qs.filter(rank=1).count()
    return {
        'authenticated': True,
        'username': request.user.username,
        'email': request.user.email or '',
        'stats': {
            'matches': agg['matches'] or 0,
            'best_score': agg['best_score'] or 0,
            'wins': wins,
        },
    }


@ensure_csrf_cookie
@require_GET
def index(request):
    """Serve the Whole.io game interface."""
    return render(
        request,
        'game/index.html',
        {
            'skins': SKINS_METADATA,
            'modes': MatchResult.MODE_CHOICES,
            'difficulties': DIFFICULTIES_METADATA,
            'arena_maps': ARENA_MAPS_METADATA,
            'initial_leaderboard': _leaderboard_payload(
                mode=MatchResult.MODE_CLASSIC,
                difficulty=MatchResult.DIFFICULTY_NORMAL,
            ),
            'initial_auth': _auth_payload(request),
        },
    )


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
