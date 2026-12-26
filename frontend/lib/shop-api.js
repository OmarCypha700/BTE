// Browser calls to the public shop API. They send no cookies.

export class ShopError extends Error {
  constructor(status, code, message, details = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function shopApi(path, { body, headers = {}, signal } = {}) {
  let response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method: body ? "POST" : "GET",
      credentials: "omit",
      headers: { Accept: "application/json", ...(body && { "Content-Type": "application/json" }), ...headers },
      body: body && JSON.stringify(body),
      signal,
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new ShopError(0, "OFFLINE", "Could not reach the store. Check your connection and try again.");
  }
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const problem = data?.error;
    throw new ShopError(response.status, problem?.code, problem?.message ?? "The request failed.", problem?.details);
  }
  return data;
}
