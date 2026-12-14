import { ApiResponse } from '../types/api';

export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
  }
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/v1${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  const body = (await res.json().catch(() => ({}))) as Partial<ApiResponse<T>>;
  if (!res.ok || !body.success) {
    throw new ApiClientError(
      res.status,
      body.error?.code ?? 'REQUEST_FAILED',
      body.message ?? `Request failed with status ${res.status}`
    );
  }
  return body.data as T;
}
