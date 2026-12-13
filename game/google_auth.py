import base64
import hashlib
import json
import re
import secrets
import urllib.error
import urllib.parse
import urllib.request

from django.conf import settings
from django.contrib.auth import get_user_model
from django.db import transaction
from django.urls import reverse

from .models import GoogleAccount

User = get_user_model()

GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
GOOGLE_USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo'
VALID_GOOGLE_ISSUERS = {'https://accounts.google.com', 'accounts.google.com'}
USERNAME_SANITIZE_RE = re.compile(r'[^A-Za-z0-9_.-]+')


class GoogleAuthError(Exception):
    """Raised when Google OAuth verification or user resolution fails."""

    def __init__(self, error_code: str, message: str = ''):
        super().__init__(message or error_code)
        self.error_code = error_code


def is_google_oauth_configured() -> bool:
    """Return True when official Google OAuth client credentials are configured."""
    return bool(settings.GOOGLE_OAUTH_CLIENT_ID and settings.GOOGLE_OAUTH_CLIENT_SECRET)


def get_google_redirect_uri(request) -> str:
    """Return the configured OAuth redirect URI or derive it from the current request."""
    if settings.GOOGLE_OAUTH_REDIRECT_URI:
        return settings.GOOGLE_OAUTH_REDIRECT_URI
    return request.build_absolute_uri(reverse('game:google_callback'))


def build_pkce_pair() -> tuple[str, str]:
    """Generate a (code_verifier, code_challenge) pair for OAuth 2.0 PKCE (S256)."""
    verifier = secrets.token_urlsafe(64)
    digest = hashlib.sha256(verifier.encode('ascii')).digest()
    challenge = base64.urlsafe_b64encode(digest).rstrip(b'=').decode('ascii')
    return verifier, challenge


def build_google_authorize_url(request, state: str, code_challenge: str) -> str:
    """Construct the official Google OAuth 2.0 authorization URL."""
    params = {
        'client_id': settings.GOOGLE_OAUTH_CLIENT_ID,
        'redirect_uri': get_google_redirect_uri(request),
        'response_type': 'code',
        'scope': 'openid email profile',
        'state': state,
        'code_challenge': code_challenge,
        'code_challenge_method': 'S256',
        'prompt': 'select_account',
        'access_type': 'online',
    }
    return f'{GOOGLE_AUTH_URL}?{urllib.parse.urlencode(params)}'


def _http_json(req: urllib.request.Request, timeout: float = 10.0) -> dict:
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            raw = resp.read().decode('utf-8')
    except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError, OSError) as exc:
        raise GoogleAuthError('google_failed', str(exc)) from exc

    try:
        data = json.loads(raw)
    except (ValueError, json.JSONDecodeError) as exc:
        raise GoogleAuthError('google_failed', 'Invalid JSON from Google') from exc

    if not isinstance(data, dict):
        raise GoogleAuthError('google_failed', 'Unexpected response format from Google')
    return data


def exchange_code_for_tokens(code: str, redirect_uri: str, code_verifier: str) -> dict:
    """Exchange an authorization code for Google OAuth tokens."""
    body = urllib.parse.urlencode(
        {
            'code': code,
            'client_id': settings.GOOGLE_OAUTH_CLIENT_ID,
            'client_secret': settings.GOOGLE_OAUTH_CLIENT_SECRET,
            'redirect_uri': redirect_uri,
            'grant_type': 'authorization_code',
            'code_verifier': code_verifier,
        }
    ).encode('utf-8')
    req = urllib.request.Request(
        GOOGLE_TOKEN_URL,
        data=body,
        headers={'Content-Type': 'application/x-www-form-urlencoded'},
        method='POST',
    )
    return _http_json(req)


def _decode_jwt_payload(id_token: str) -> dict | None:
    parts = id_token.split('.')
    if len(parts) != 3:
        return None
    payload_segment = parts[1]
    padded = payload_segment + '=' * (-len(payload_segment) % 4)
    try:
        decoded = base64.urlsafe_b64decode(padded.encode('ascii')).decode('utf-8')
        claims = json.loads(decoded)
    except (ValueError, UnicodeDecodeError, json.JSONDecodeError):
        return None
    return claims if isinstance(claims, dict) else None


def fetch_google_userinfo(access_token: str) -> dict:
    """Fetch the authenticated user's profile from Google's OpenID Connect UserInfo endpoint."""
    req = urllib.request.Request(
        GOOGLE_USERINFO_URL,
        headers={'Authorization': f'Bearer {access_token}'},
        method='GET',
    )
    return _http_json(req)


def _sanitize_username_candidate(raw: str) -> str:
    cleaned = USERNAME_SANITIZE_RE.sub('_', raw.strip()).strip('._-')
    return cleaned[:24]


def generate_unique_username(full_name: str, email: str) -> str:
    """Generate a unique username conforming to ^[A-Za-z0-9_.-]{3,24}$."""
    base = _sanitize_username_candidate(full_name)
    if len(base) < 3 and email:
        base = _sanitize_username_candidate(email.split('@', 1)[0])
    if len(base) < 3:
        base = 'Player'

    if not User.objects.filter(username__iexact=base).exists():
        return base

    counter = 2
    while True:
        suffix = f'_{counter}'
        candidate = f'{base[: 24 - len(suffix)]}{suffix}'
        if not User.objects.filter(username__iexact=candidate).exists():
            return candidate
        counter += 1


@transaction.atomic
def resolve_or_create_google_user(userinfo: dict):
    """Find an existing linked/email-matched user or create a new user for a Google profile."""
    google_sub = str(userinfo.get('sub', '')).strip()
    if not google_sub:
        raise GoogleAuthError('google_failed', 'Missing Google account identifier.')

    email_verified = userinfo.get('email_verified') is True or str(
        userinfo.get('email_verified', '')
    ).lower() == 'true'
    if not email_verified:
        raise GoogleAuthError('google_unverified_email', 'Google account email is not verified.')

    email = str(userinfo.get('email', '')).strip()[:254]
    full_name = str(userinfo.get('name', '')).strip()[:150]
    raw_picture = str(userinfo.get('picture', '')).strip()[:500]
    avatar_url = raw_picture if raw_picture.startswith('https://') else ''

    existing_link = GoogleAccount.objects.select_related('user').filter(google_sub=google_sub).first()
    if existing_link is not None:
        changed_fields = []
        if email and existing_link.email != email:
            existing_link.email = email
            changed_fields.append('email')
        if full_name and existing_link.full_name != full_name:
            existing_link.full_name = full_name
            changed_fields.append('full_name')
        if avatar_url != existing_link.avatar_url:
            existing_link.avatar_url = avatar_url
            changed_fields.append('avatar_url')
        if changed_fields:
            existing_link.save(update_fields=[*changed_fields, 'updated_at'])
        return existing_link.user

    if email:
        email_matches = User.objects.filter(email__iexact=email)
        if email_matches.count() == 1:
            matched_user = email_matches.first()
            if not GoogleAccount.objects.filter(user=matched_user).exists():
                if not matched_user.email:
                    matched_user.email = email
                    matched_user.save(update_fields=['email'])
                GoogleAccount.objects.create(
                    user=matched_user,
                    google_sub=google_sub,
                    email=email,
                    full_name=full_name,
                    avatar_url=avatar_url,
                )
                return matched_user

    username = generate_unique_username(full_name, email)
    user = User.objects.create_user(username=username, email=email)
    user.set_unusable_password()
    user.save(update_fields=['password'])

    GoogleAccount.objects.create(
        user=user,
        google_sub=google_sub,
        email=email,
        full_name=full_name,
        avatar_url=avatar_url,
    )
    return user


def authenticate_google_callback(request, code: str, code_verifier: str):
    """Complete the OAuth 2.0 callback exchange and return the signed-in Django User."""
    token_data = exchange_code_for_tokens(
        code=code,
        redirect_uri=get_google_redirect_uri(request),
        code_verifier=code_verifier,
    )

    id_token = token_data.get('id_token')
    id_claims = None
    if isinstance(id_token, str) and id_token:
        id_claims = _decode_jwt_payload(id_token)
        if id_claims is None:
            raise GoogleAuthError('google_failed', 'Invalid Google ID token.')
        if id_claims.get('aud') != settings.GOOGLE_OAUTH_CLIENT_ID:
            raise GoogleAuthError('google_failed', 'Google ID token audience mismatch.')
        if id_claims.get('iss') not in VALID_GOOGLE_ISSUERS:
            raise GoogleAuthError('google_failed', 'Google ID token issuer mismatch.')

    access_token = str(token_data.get('access_token', '')).strip()
    if access_token:
        userinfo = fetch_google_userinfo(access_token)
        if id_claims and id_claims.get('sub') and userinfo.get('sub') != id_claims.get('sub'):
            raise GoogleAuthError('google_failed', 'Google subject mismatch.')
    elif id_claims is not None:
        userinfo = id_claims
    else:
        raise GoogleAuthError('google_failed', 'Missing access token from Google.')

    return resolve_or_create_google_user(userinfo)
