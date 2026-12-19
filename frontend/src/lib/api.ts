const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "") ??
  (process.env.NODE_ENV === "production" ? undefined : "http://localhost:4000/api/v1");

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export interface ApiAuthContext {
  token?: string | null;
  devClerkUserId?: string | null;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit & { auth?: ApiAuthContext } = {}
): Promise<T> {
  if (!API_BASE_URL) {
    throw new ApiError(503, "API_NOT_CONFIGURED", "The production API address is missing.");
  }

  const { auth, headers, ...rest } = options;

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: {
      "Content-Type": "application/json",
      ...(auth?.token ? { Authorization: `Bearer ${auth.token}` } : {}),
      ...(!auth?.token && auth?.devClerkUserId
        ? { "x-dev-clerk-user-id": auth.devClerkUserId }
        : {}),
      ...headers,
    },
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error?.code ?? "REQUEST_FAILED",
      payload?.error?.message ?? `Request failed with status ${response.status}`,
      payload?.error?.details
    );
  }

  return payload as T;
}
