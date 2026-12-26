from django.urls import path

from . import account_views as account
from . import views

urlpatterns = [
    path("auth/csrf/", views.CsrfView.as_view()),
    path("auth/session/", views.SessionView.as_view()),
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/password-reset/", views.ResetRequestView.as_view()),
    path("auth/password-reset/confirm/", views.ResetConfirmView.as_view()),
    path("auth/password/", views.PasswordChangeView.as_view()),
    path("account/profile/", account.ProfileView.as_view()),
    path("account/addresses/", account.AddressList.as_view()),
    path("account/addresses/<uuid:pk>/", account.AddressDetail.as_view()),
    path("account/orders/", account.AccountOrderList.as_view()),
]
