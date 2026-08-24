const rawBaseUrl = String(import.meta.env.VITE_API_BASE_URL || "").trim();

export const isHttpBackendConfigured = Boolean(rawBaseUrl);

function trimTrailingSlash(value) {
  return String(value || "").replace(/\/+$/, "");
}

export function getApiBaseUrl() {
  return trimTrailingSlash(rawBaseUrl);
}

function joinUrl(path) {
  const base = getApiBaseUrl();
  const suffix = String(path || "").startsWith("/") ? path : `/${String(path || "")}`;
  return `${base}${suffix}`;
}

function toError(message, details = null, status = 500) {
  const error = new Error(String(message || "Error de backend."));
  error.details = details;
  error.status = status;
  return error;
}

export async function apiRequest(path, options = {}) {
  if (!isHttpBackendConfigured) {
    return { data: null, error: toError("Backend HTTP no configurado.", null, 500) };
  }

  const {
    method = "GET",
    headers = {},
    body,
    credentials = "omit",
    timeoutMs = 15000,
    signal,
  } = options;

  const requestController = new AbortController();
  const normalizedTimeoutMs = Number.isFinite(Number(timeoutMs))
    ? Math.max(0, Number(timeoutMs))
    : 15000;
  const timeoutId = normalizedTimeoutMs > 0
    ? globalThis.setTimeout(() => requestController.abort("timeout"), normalizedTimeoutMs)
    : null;
  const abortFromCaller = () => requestController.abort(signal?.reason || "cancelled");
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener?.("abort", abortFromCaller, { once: true });

  const finalHeaders = { ...(headers || {}) };
  const requestOptions = {
    method,
    headers: finalHeaders,
    credentials,
    signal: requestController.signal,
  };

  if (body !== undefined) {
    finalHeaders["Content-Type"] = finalHeaders["Content-Type"] || "application/json";
    requestOptions.body = typeof body === "string" ? body : JSON.stringify(body);
  }

  try {
    const response = await fetch(joinUrl(path), requestOptions);
    const text = await response.text();
    const parsed = text ? (() => {
      try {
        return JSON.parse(text);
      } catch {
        return text;
      }
    })() : null;

    if (!response.ok) {
      const message = typeof parsed === "object" && parsed
        ? parsed.error || parsed.message || response.statusText
        : response.statusText;
      const details = typeof parsed === "object" && parsed ? parsed.details ?? parsed : parsed;
      return { data: null, error: toError(message, details, response.status) };
    }

    if (parsed && typeof parsed === "object" && parsed.ok === false) {
      return { data: null, error: toError(parsed.error || "Error de backend.", parsed.details ?? parsed, response.status) };
    }

    return {
      data: parsed && typeof parsed === "object" && Object.prototype.hasOwnProperty.call(parsed, "data")
        ? parsed.data
        : parsed,
      error: null,
    };
  } catch (error) {
    const timedOut = requestController.signal.aborted && signal?.aborted !== true;
    return {
      data: null,
      error: toError(
        timedOut ? "La solicitud tardó demasiado. Volvé a intentarlo." : (error?.message || "No se pudo conectar con el backend."),
        error,
        0,
      ),
    };
  } finally {
    if (timeoutId != null) globalThis.clearTimeout(timeoutId);
    signal?.removeEventListener?.("abort", abortFromCaller);
  }
}
