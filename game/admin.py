from django.contrib import admin

from .models import GoogleAccount, MatchResult, PlayerSkinProgress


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


@admin.register(GoogleAccount)
class GoogleAccountAdmin(admin.ModelAdmin):
    list_display = ('user', 'email', 'full_name', 'google_sub', 'updated_at')
    search_fields = ('user__username', 'email', 'full_name', 'google_sub')
    readonly_fields = ('created_at', 'updated_at')


@admin.register(PlayerSkinProgress)
class PlayerSkinProgressAdmin(admin.ModelAdmin):
    list_display = ('user', 'updated_at')
    search_fields = ('user__username',)
    readonly_fields = ('updated_at',)
