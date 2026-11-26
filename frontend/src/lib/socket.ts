import { io, Socket } from 'socket.io-client';
import { getWsBaseUrl } from './api';

let socketInstance: Socket | null = null;
let currentToken: string | null = null;

export function getSeatsSocket(sessionToken: string): Socket {
  if (socketInstance && currentToken === sessionToken) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }

  currentToken = sessionToken;
  const wsBase = getWsBaseUrl();
  const targetUrl = wsBase ? `${wsBase}/seats` : '/seats';

  socketInstance = io(targetUrl, {
    transports: ['websocket', 'polling'],
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    auth: { sessionToken },
    query: { sessionToken },
  });

  return socketInstance;
}
