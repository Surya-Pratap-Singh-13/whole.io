from django.contrib import admin

from .models import MatchResult


@admin.register(MatchResult)
class MatchResultAdmin(admin.ModelAdmin):
    list_display = (
        'player_name',
        'user',
        'mode',
        'difficulty',
        'score',
        'objects_eaten',
        'holes_eaten',
        'rank',
        'created_at',
    )
    list_filter = ('mode', 'difficulty', 'skin')
    search_fields = ('player_name', 'user__username')
    ordering = ('-score', '-created_at')
