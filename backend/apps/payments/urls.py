from django.urls import path

from . import views

urlpatterns = [
    path("orders/<slug:reference>/pay/", views.StartPaymentView.as_view()),
    path("orders/<slug:reference>/check-payment/", views.CheckPaymentView.as_view()),
    path("payments/paystack/webhook/", views.PaystackWebhookView.as_view()),
]
