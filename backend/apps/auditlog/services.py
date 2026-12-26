from .models import AuditLog


def record(actor, action, obj, summary=None):
    """Call inside the same transaction as the change it describes."""
    AuditLog.objects.create(
        actor=actor,
        actor_email=getattr(actor, "email", ""),
        action=action,
        object_type=obj._meta.label_lower,
        object_id=str(obj.pk),
        summary=summary or {},
    )
