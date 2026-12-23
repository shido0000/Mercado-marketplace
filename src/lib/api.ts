// Auth token stays strictly in JS memory (never persisted in localStorage/sessionStorage)
let sessionToken: string | null = null;

export function setApiToken(token: string | null): void {
  sessionToken = token;
}

export function getApiToken(): string | null {
  return sessionToken;
}

export class ApiRequestError extends Error {
  status: number;
  code: string;
  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (sessionToken) {
    headers.set('Authorization', `Bearer ${sessionToken}`);
  }
  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let data: Record<string, unknown> = {};
  if (text) {
    try {
      data = JSON.parse(text) as Record<string, unknown>;
    } catch {
      data = {};
    }
  }
  if (!res.ok) {
    throw new ApiRequestError(
      res.status,
      String(data.code || 'API_ERROR'),
      String(data.message || 'Ocurrió un error al comunicarse con el servidor.')
    );
  }
  return data as T;
}
