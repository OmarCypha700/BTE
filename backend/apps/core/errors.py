"""One error shape for the API: {"error": {"code", "message", "details"}}."""

from rest_framework.exceptions import APIException, ValidationError
from rest_framework.views import exception_handler

CODES = {
    400: "VALIDATION_ERROR",
    401: "NOT_AUTHENTICATED",
    403: "PERMISSION_DENIED",
    404: "NOT_FOUND",
    405: "METHOD_NOT_ALLOWED",
    429: "RATE_LIMITED",
}


class ApiProblem(APIException):
    """A business refusal with its own code, such as INSUFFICIENT_STOCK."""

    def __init__(self, status_code, code, message, details=None):
        super().__init__(message)
        self.status_code = status_code
        self.code = code
        self.message = message
        self.details = details or {}


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is None:
        return None
    if isinstance(exc, ApiProblem):
        error = {"code": exc.code, "message": exc.message, "details": exc.details}
        response.data = {"error": error}
        return response
    data = response.data
    if isinstance(exc, ValidationError):
        message = "Check the highlighted fields."
        details = data if isinstance(data, dict) else {"non_field_errors": data}
        if "non_field_errors" in details:
            message = " ".join(str(item) for item in details["non_field_errors"])
    else:
        message, details = str(data.get("detail", "Request failed.")), {}
    code = CODES.get(response.status_code, "ERROR")
    response.data = {"error": {"code": code, "message": message, "details": details}}
    return response
