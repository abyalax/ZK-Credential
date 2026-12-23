import type { Server } from 'node:http';

/** Closes a Node HTTP server, dropping open connections so SSE streams cannot block shutdown. */
export const closeHttpServer = (server: Server): Promise<void> =>
  new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
    // Open SSE streams would keep `close` waiting forever.
    server.closeAllConnections();
  });
