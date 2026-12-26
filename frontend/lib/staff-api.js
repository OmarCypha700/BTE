// Browser calls that carry the session cookie, for staff and signed-in customers.
// Django enforces every permission; this only reports them.

export class ApiError extends Error {
  constructor(status, message, details = {}) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

const csrfToken = () => document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/)?.[1] ?? "";

export async function staffApi(path, { method = "GET", body, headers: extra } = {}) {
  const headers = { Accept: "application/json", ...extra };
  if (method !== "GET") {
    if (!csrfToken()) await fetch("/api/v1/auth/csrf/");
    headers["X-CSRFToken"] = csrfToken();
  }
  const isForm = body instanceof FormData;
  if (body && !isForm) headers["Content-Type"] = "application/json";

  let response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      headers,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new ApiError(0, "Could not reach the server.");
  }
  if (response.status === 204) return null;
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error;
    throw new ApiError(response.status, error?.message ?? "The request failed.", error?.details);
  }
  return data;
}
