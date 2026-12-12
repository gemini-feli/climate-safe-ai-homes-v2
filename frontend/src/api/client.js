/**
 * Shared HTTP request helper with consistent error reporting for API routes.
 */
export async function requestJson(url, options = {}) {
  const response = await fetch(url, options);
  const rawText = await response.text();

  let data = null;
  try {
    data = rawText ? JSON.parse(rawText) : null;
  } catch {
    data = rawText;
  }

  if (!response.ok) {
    const message =
      (data && typeof data === "object" && (data.error || data.detail || data.message)) ||
      (typeof data === "string" && data) ||
      `Request failed (HTTP ${response.status} ${response.statusText})`;
    throw new Error(message);
  }

  return data;
}
