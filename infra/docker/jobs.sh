#!/bin/sh
# Scheduled work, one round every five minutes. A failed step is logged and retried next round.
round=0
while true; do
  # Ask the provider first, so that a paid order is not released (TDR-054).
  if [ -n "$PAYSTACK_SECRET_KEY" ]; then
    python manage.py reconcile_payments || echo "JOB FAILED: reconcile_payments"
  fi
  python manage.py release_expired_orders || echo "JOB FAILED: release_expired_orders"
  # 288 rounds is one day.
  if [ $((round % 288)) -eq 0 ]; then
    python manage.py clearsessions || echo "JOB FAILED: clearsessions"
  fi
  round=$((round + 1))
  sleep 300
done
