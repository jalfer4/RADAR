import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { verifyAccessToken } from '../../../BuildingBlocks/Security/jwt.js';
import { domainEvents } from '../../../BuildingBlocks/SharedKernel/events.js';

export function attachRealtimeHub(
  httpServer: HttpServer,
  jwtSecret: string,
  corsOrigins: string[],
): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: corsOrigins,
      credentials: true,
    },
    path: '/socket.io',
  });

  io.use(async (socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ||
        (socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '') ?? '');
      if (!token) {
        return next(new Error('Token JWT requerido para tiempo real'));
      }
      const claims = await verifyAccessToken(token, jwtSecret);
      socket.data.tenantId = claims.tenantId;
      socket.data.userId = claims.sub;
      socket.data.username = claims.username;
      return next();
    } catch {
      return next(new Error('Token JWT inválido o expirado'));
    }
  });

  io.on('connection', (socket) => {
    const tenantId = socket.data.tenantId as string;
    const room = `tenant:${tenantId}`;
    void socket.join(room);
    socket.emit('radar:connected', {
      room,
      connectedAt: new Date().toISOString(),
    });
  });

  domainEvents.on('alert.created', (payload) => {
    io.to(`tenant:${payload.tenantId}`).emit('alert:created', payload);
  });

  domainEvents.on('alert.updated', (payload) => {
    io.to(`tenant:${payload.tenantId}`).emit('alert:updated', payload);
  });

  domainEvents.on('asset.statusChanged', (payload) => {
    io.to(`tenant:${payload.tenantId}`).emit('asset:statusChanged', payload);
  });

  domainEvents.on('topology.changed', (payload) => {
    io.to(`tenant:${payload.tenantId}`).emit('topology:changed', payload);
  });

  return io;
}
