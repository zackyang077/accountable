import { useSyncExternalStore } from "react";

export type ApiErrorKind = "fields" | "missing" | "connection" | "server";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly fields: Record<string, string>;

  constructor(kind: ApiErrorKind, message: string, fields: Record<string, string> = {}) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.fields = fields;
  }
}

export const CONNECTION_MESSAGE = "Can't reach Accountable. Check that it's still running.";

let connectionLost = false;
const listeners = new Set<() => void>();
const reconnectListeners = new Set<() => void>();

function setConnectionLost(lost: boolean) {
  if (lost === connectionLost) return;
  connectionLost = lost;
  listeners.forEach((listener) => listener());
  if (!lost) reconnectListeners.forEach((listener) => listener());
}

/** Runs each time the connection comes back, whichever reply showed it. */
export function onReconnect(listener: () => void) {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function isConnectionLost() {
  return connectionLost;
}

export function useConnectionLost() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => connectionLost,
  );
}

type Options = {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

async function responseError(reply: Response): Promise<ApiError> {
  const data: unknown = await reply.json().catch(() => null);
  const object = data && typeof data === "object" ? data : {};
  const detail = "detail" in object && typeof object.detail === "string" ? object.detail : undefined;
  if (reply.status === 404) return new ApiError("missing", detail ?? "That record no longer exists.");
  if (reply.status === 422) {
    const fields: Record<string, string> = {};
    if ("fields" in object && object.fields && typeof object.fields === "object") {
      for (const [name, message] of Object.entries(object.fields)) {
        if (typeof message === "string") fields[name] = message;
      }
    }
    return new ApiError("fields", detail ?? "Check the form.", fields);
  }
  return new ApiError("server", detail ?? "Something went wrong.");
}

export async function api<T>(path: string, { method = "GET", body, signal }: Options = {}): Promise<T> {
  let reply: Response;
  try {
    reply = await fetch(`/api${path}`, {
      method,
      signal,
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }

  // The backend answers every error in JSON. A non-JSON 5xx comes from the dev
  // server, which is still up but can't reach the backend behind it.
  const isJson = reply.headers.get("content-type")?.includes("application/json") ?? false;
  if (reply.status >= 500 && !isJson) {
    setConnectionLost(true);
    throw new ApiError("connection", CONNECTION_MESSAGE);
  }
  setConnectionLost(false);

  if (reply.ok) {
    return (reply.status === 204 ? undefined : await reply.json()) as T;
  }

  throw await responseError(reply);
}
