"""Turn an untrusted upload into two clean WEBP files."""

import io
import uuid

from django.core.files.base import ContentFile
from PIL import Image, ImageOps, UnidentifiedImageError
from rest_framework.exceptions import ValidationError

MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 40_000_000
ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_IMAGES_PER_PRODUCT = 8


def _encode(image, size, name):
    copy = image.copy()
    copy.thumbnail((size, size))
    buffer = io.BytesIO()
    copy.save(buffer, "WEBP", quality=85)
    return ContentFile(buffer.getvalue(), name=name)


def process_upload(upload):
    """Return (full, thumbnail). Re-encoding drops metadata and any hidden payload."""
    if upload.size > MAX_BYTES:
        raise ValidationError({"image": "The image must be 5 MB or smaller."})
    try:
        # `formats` keeps every other decoder from seeing the upload.
        with Image.open(upload, formats=sorted(ALLOWED_FORMATS)) as probe:
            # Read from the header, before any pixels are decoded.
            if probe.width * probe.height > MAX_PIXELS:
                raise ValidationError({"image": "The image dimensions are too large."})
            image = ImageOps.exif_transpose(probe)
            image = image.convert("RGBA" if image.has_transparency_data else "RGB")
    except (UnidentifiedImageError, OSError, SyntaxError, Image.DecompressionBombError) as error:
        raise ValidationError({"image": "Use a readable JPEG, PNG or WEBP image."}) from error

    name = f"{uuid.uuid4().hex}.webp"
    return _encode(image, 1600, name), _encode(image, 600, name)
