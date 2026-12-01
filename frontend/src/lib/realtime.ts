import { io, type Socket } from 'socket.io-client';
import { getAccessToken } from './api';

export interface LiveAlertEvent {
  alertId: string;
  severity: string;
  title: string;
  message: string;
  affectedCount: number;
  createdAt: string;
}

export function createRealtimeSocket(): Socket | null {
  const token = getAccessToken();
  if (!token) return null;

  return io('/', {
    path: '/socket.io',
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionDelay: 2000,
    reconnectionAttempts: 10,
  });
}
