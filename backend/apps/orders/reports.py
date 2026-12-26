"""Sales and stock reports, on screen and as CSV. No customer details are included."""

import csv
import datetime as dt

from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import serializers
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import StaffPermission
from apps.inventory.models import InventoryItem

from .models import Order, OrderItem

MAX_DAYS = 366


class Period(serializers.Serializer):
    start = serializers.DateField(required=False)
    end = serializers.DateField(required=False)

    def validate(self, data):
        data["end"] = data.get("end") or timezone.localdate()
        data["start"] = data.get("start") or data["end"] - dt.timedelta(days=29)
        if data["start"] > data["end"]:
            raise serializers.ValidationError("The start date is after the end date.")
        if (data["end"] - data["start"]).days >= MAX_DAYS:
            raise serializers.ValidationError("Choose a period of one year or less.")
        return data


def period(request):
    serializer = Period(data=request.query_params)
    serializer.is_valid(raise_exception=True)
    start, end = serializer.validated_data["start"], serializer.validated_data["end"]
    after = end + dt.timedelta(days=1)
    return (
        start,
        end,
        tuple(timezone.make_aware(dt.datetime.combine(day, dt.time.min)) for day in (start, after)),
    )


def money(value):
    return f"{value or 0:.2f}"


def paid_orders(window):
    """Money verified as received in the window, leaving out what is owed back."""
    return Order.objects.filter(
        payment_status="paid", paid_at__gte=window[0], paid_at__lt=window[1]
    ).exclude(status="cancelled")


def summary(orders):
    totals = orders.aggregate(count=Count("id"), value=Sum("grand_total"))
    return {"orders": totals["count"], "value": money(totals["value"])}


class SalesReport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_revenue"}

    def get(self, request):
        start, end, window = period(request)
        paid = paid_orders(window)
        totals = paid.aggregate(
            orders=Count("id"),
            subtotal=Sum("subtotal"),
            discount=Sum("discount_total"),
            delivery=Sum("delivery_fee"),
            revenue=Sum("grand_total"),
        )
        lines = OrderItem.objects.filter(order__in=paid)
        placed = Order.objects.filter(created_at__gte=window[0], created_at__lt=window[1])
        by_day = (
            paid.annotate(day=TruncDate("paid_at"))
            .values("day")
            .annotate(orders=Count("id"), revenue=Sum("grand_total"))
            .order_by("day")
        )
        by_item = (
            lines.values("sku", "product_name", "variant_label")
            .annotate(units=Sum("quantity"), revenue=Sum("line_total"))
            .order_by("-revenue", "sku")[:50]
        )
        return Response(
            {
                "start": start,
                "end": end,
                "totals": {
                    "orders": totals.pop("orders"),
                    "units": lines.aggregate(n=Sum("quantity"))["n"] or 0,
                    **{key: money(value) for key, value in totals.items()},
                },
                # Never part of revenue: not yet paid, and paid but to be refunded.
                "unpaid": summary(
                    placed.filter(payment_status__in=["pending", "failed"]).exclude(
                        status="cancelled"
                    )
                ),
                "refund_due": summary(
                    Order.objects.filter(
                        payment_status="paid",
                        status="cancelled",
                        paid_at__gte=window[0],
                        paid_at__lt=window[1],
                    )
                ),
                "by_day": [{**row, "revenue": money(row["revenue"])} for row in by_day],
                "by_item": [{**row, "revenue": money(row["revenue"])} for row in by_item],
            }
        )


def cell(value):
    """A spreadsheet must not run a value as a formula."""
    text = str(value)
    return f"'{text}" if text.startswith(("=", "+", "-", "@", "\t", "\r")) else text


def csv_response(filename, header, rows):
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="{filename}"'
    response["Cache-Control"] = "no-store"
    response.write("\ufeff")  # So that Excel reads UTF-8.
    writer = csv.writer(response)
    writer.writerow(header)
    writer.writerows([cell(value) for value in row] for row in rows)
    return response


class SalesExport(APIView):
    """One row per paid order, or per item sold with `?detail=items`."""

    permission_classes = [StaffPermission]
    perms = {"GET": "orders.view_revenue"}

    def get(self, request):
        start, end, window = period(request)
        paid = paid_orders(window)
        if request.query_params.get("detail") == "items":
            lines = (
                OrderItem.objects.filter(order__in=paid)
                .select_related("order")
                .order_by("order__paid_at", "order__reference", "sku")
            )
            return csv_response(
                f"items-sold-{start}-to-{end}.csv",
                [
                    "Paid on",
                    "Order",
                    "SKU",
                    "Product",
                    "Variant",
                    "Quantity",
                    "Unit price GHS",
                    "Line total GHS",
                ],
                (
                    [
                        timezone.localdate(line.order.paid_at),
                        line.order.reference,
                        line.sku,
                        line.product_name,
                        line.variant_label,
                        line.quantity,
                        money(line.unit_price),
                        money(line.line_total),
                    ]
                    for line in lines.iterator()
                ),
            )
        return csv_response(
            f"sales-{start}-to-{end}.csv",
            [
                "Paid on",
                "Order",
                "Status",
                "Items GHS",
                "Discount GHS",
                "Delivery GHS",
                "Total GHS",
            ],
            (
                [
                    timezone.localdate(order.paid_at),
                    order.reference,
                    order.get_status_display(),
                    money(order.subtotal),
                    money(order.discount_total),
                    money(order.delivery_fee),
                    money(order.grand_total),
                ]
                for order in paid.order_by("paid_at", "reference").iterator()
            ),
        )


def stock_rows():
    items = InventoryItem.objects.select_related(
        "variant__product__brand", "variant__product__category"
    ).order_by("variant__product__name", "variant__sku")
    for item in items:
        variant = item.variant
        yield {
            "sku": variant.sku,
            "product": variant.product.name,
            "brand": variant.product.brand.name,
            "category": variant.product.category.name,
            "variant": variant.label,
            "active": variant.is_active,
            "on_hand": item.quantity_on_hand,
            "reserved": item.quantity_reserved,
            "available": item.available,
            "status": item.status,
        }


class StockReport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "inventory.view_inventoryitem"}

    def get(self, request):
        rows = list(stock_rows())
        active = [row for row in rows if row["active"]]
        return Response(
            {
                "totals": {
                    "variants": len(active),
                    "on_hand": sum(row["on_hand"] for row in rows),
                    "reserved": sum(row["reserved"] for row in rows),
                    "low_stock": sum(row["status"] == "low_stock" for row in active),
                    "out_of_stock": sum(row["status"] == "out_of_stock" for row in active),
                },
                # The full list is the CSV; the screen shows what needs restocking.
                "attention": [row for row in active if row["status"] != "in_stock"][:100],
            }
        )


class StockExport(APIView):
    permission_classes = [StaffPermission]
    perms = {"GET": "inventory.view_inventoryitem"}

    def get(self, request):
        keys = [
            "sku",
            "product",
            "brand",
            "category",
            "variant",
            "active",
            "on_hand",
            "reserved",
            "available",
            "status",
        ]
        return csv_response(
            f"stock-{timezone.localdate()}.csv",
            [key.replace("_", " ").capitalize() for key in keys],
            ([row[key] for key in keys] for row in stock_rows()),
        )
