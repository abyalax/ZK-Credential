import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Express } from 'express';
import { closeHttpServer } from './close-server.js';
import type { HttpConfig } from './config.js';
import { type AppOptions, createApp } from './create-app.js';

export interface RunningServer {
  /** Base URL with the real port (useful when `port` was 0). */
  readonly url: string;
  /** Lets the current run finish, drops open event streams, then stops listening. */
  readonly close: () => Promise<void>;
}

const listening = (app: Express, config: HttpConfig): Promise<Server> =>
  new Promise((resolve, reject) => {
    const server = app.listen(config.port, config.host);
    server.once('listening', () => resolve(server));
    server.once('error', reject);
  });

export const startHttpServer = async (options: AppOptions, config: HttpConfig): Promise<RunningServer> => {
  const { app, runs } = await createApp({ ...options, identityConfig: config.identity });
  const server = await listening(app, config);
  const address = server.address();
  if (!address) throw new Error('Server address is null');
  const { port } = typeof address === 'string' ? { port: Number.parseInt(address, 10) } : (address as AddressInfo);
  return {
    url: `http://${config.host}:${port}`,
    close: async () => {
      await runs.idle();
      await closeHttpServer(server);
    },
  };
};
