from django.conf import settings
from django.db import models

from .skins import SKIN_CHOICES, default_stats_dict


class MatchResult(models.Model):
    """Stores completed Whole.io match statistics for the leaderboard."""

    MODE_CLASSIC = 'classic'
    MODE_BLITZ = 'blitz'
    MODE_ENDLESS = 'endless'

    MODE_CHOICES = [
        (MODE_CLASSIC, 'Classic (2:00)'),
        (MODE_BLITZ, 'Blitz (1:00)'),
        (MODE_ENDLESS, 'Endless'),
    ]

    DIFFICULTY_EASY = 'easy'
    DIFFICULTY_NORMAL = 'normal'
    DIFFICULTY_HARD = 'hard'
    DIFFICULTY_EXTREME = 'extreme'

    DIFFICULTY_CHOICES = [
        (DIFFICULTY_EASY, 'Easy'),
        (DIFFICULTY_NORMAL, 'Normal'),
        (DIFFICULTY_HARD, 'Hard'),
        (DIFFICULTY_EXTREME, 'Extreme'),
    ]

    SKIN_CHOICES = SKIN_CHOICES

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='match_results',
    )
    player_name = models.CharField(max_length=24)
    skin = models.CharField(max_length=32, choices=SKIN_CHOICES, default='cyan')
    mode = models.CharField(max_length=16, choices=MODE_CHOICES, default=MODE_CLASSIC)
    difficulty = models.CharField(max_length=16, choices=DIFFICULTY_CHOICES, default=DIFFICULTY_NORMAL, db_index=True)
    score = models.PositiveIntegerField(db_index=True)
    objects_eaten = models.PositiveIntegerField(default=0)
    holes_eaten = models.PositiveIntegerField(default=0)
    max_radius = models.FloatField(default=24.0)
    rank = models.PositiveSmallIntegerField(default=1)
    duration_seconds = models.PositiveIntegerField(default=120)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-score', '-created_at']

    def __str__(self) -> str:
        return f'{self.player_name} ({self.mode}/{self.difficulty}): {self.score}'

    def to_dict(self) -> dict:
        """Serialize match result for JSON API responses."""
        return {
            'id': self.id,
            'user_id': self.user_id,
            'player_name': self.player_name,
            'skin': self.skin,
            'mode': self.mode,
            'difficulty': self.difficulty,
            'score': self.score,
            'objects_eaten': self.objects_eaten,
            'holes_eaten': self.holes_eaten,
            'max_radius': round(self.max_radius, 1),
            'rank': self.rank,
            'duration_seconds': self.duration_seconds,
            'created_at': self.created_at.isoformat(),
        }


class GoogleAccount(models.Model):
    """Links an official Google account (by immutable OIDC sub) to a Django User."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='google_account',
    )
    google_sub = models.CharField(max_length=255, unique=True, db_index=True)
    email = models.EmailField(max_length=254, blank=True)
    full_name = models.CharField(max_length=150, blank=True)
    avatar_url = models.URLField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f'{self.email or self.google_sub} -> {self.user.username}'


class PlayerSkinProgress(models.Model):
    """Stores persistent Hole.io rank XP, challenge counters, streaks, and unlocked skins per user."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='skin_progress',
    )
    stats = models.JSONField(default=default_stats_dict)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return f'SkinProgress({self.user.username})'
