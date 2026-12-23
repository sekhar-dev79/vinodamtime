import { io, type Socket } from 'socket.io-client';
import type {
  ApiResponse,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@vinodam/shared-types';

export type VinodamSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export function createVinodamSocket(url: string, token: string | null): VinodamSocket {
  return io(url, {
    autoConnect: true,
    withCredentials: true,
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 600,
    reconnectionDelayMax: 4000,
    auth: token ? { token } : undefined,
  });
}

export function createIdempotencyKey(prefix = 'cmd'): string {
  const rand =
    typeof globalThis.crypto?.randomUUID === 'function'
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}-${Math.floor(Math.random() * 1e9)}`;
  return `${prefix}-${rand}`;
}

export function emitWithAck<T>(
  executor: (cb: (res: ApiResponse<T>) => void) => void,
  timeoutMs = 10000,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error('Server did not respond in time. Please check your connection.'));
      }
    }, timeoutMs);

    executor((res) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (res.ok) resolve(res.data);
      else reject(new Error(res.error.message));
    });
  });
}
