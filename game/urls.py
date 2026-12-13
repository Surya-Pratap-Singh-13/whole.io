from django.urls import path

from . import views

app_name = 'game'

urlpatterns = [
    path('', views.index, name='index'),
    path('robots.txt', views.robots_txt, name='robots_txt'),
    path('sitemap.xml', views.sitemap_xml, name='sitemap_xml'),
    path('manifest.webmanifest', views.manifest_json, name='manifest_json'),
    path('auth/google/login/', views.google_login_view, name='google_login'),
    path('auth/google/callback/', views.google_callback_view, name='google_callback'),
    path('api/auth/me/', views.auth_me_api, name='auth_me_api'),
    path('api/auth/signup/', views.signup_api, name='signup_api'),
    path('api/auth/login/', views.login_api, name='login_api'),
    path('api/auth/logout/', views.logout_api, name='logout_api'),
    path('api/leaderboard/', views.leaderboard_api, name='leaderboard_api'),
    path('api/scores/', views.submit_score_api, name='submit_score_api'),
    path('api/skins/progress/', views.skin_progress_api, name='skin_progress_api'),
    path('api/multiplayer/rooms/', views.multiplayer_rooms_api, name='mp_rooms_api'),
    path('api/multiplayer/rooms/create/', views.multiplayer_create_room_api, name='mp_create_room_api'),
    path('api/multiplayer/rooms/<str:code>/', views.multiplayer_room_detail_api, name='mp_room_detail_api'),
    path('api/multiplayer/rooms/<str:code>/join/', views.multiplayer_join_room_api, name='mp_join_room_api'),
    path('api/multiplayer/rooms/<str:code>/ready/', views.multiplayer_ready_api, name='mp_ready_api'),
    path('api/multiplayer/rooms/<str:code>/start/', views.multiplayer_start_api, name='mp_start_api'),
    path('api/multiplayer/rooms/<str:code>/finish/', views.multiplayer_finish_api, name='mp_finish_api'),
    path('api/multiplayer/rooms/<str:code>/leave/', views.multiplayer_leave_api, name='mp_leave_api'),
    path('api/multiplayer/rooms/<str:code>/sync/', views.multiplayer_sync_api, name='mp_sync_api'),
]
