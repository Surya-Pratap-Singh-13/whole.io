from django.urls import path

from . import views

app_name = 'game'

urlpatterns = [
    path('', views.index, name='index'),
    path('api/auth/me/', views.auth_me_api, name='auth_me_api'),
    path('api/auth/signup/', views.signup_api, name='signup_api'),
    path('api/auth/login/', views.login_api, name='login_api'),
    path('api/auth/logout/', views.logout_api, name='logout_api'),
    path('api/leaderboard/', views.leaderboard_api, name='leaderboard_api'),
    path('api/scores/', views.submit_score_api, name='submit_score_api'),
]
