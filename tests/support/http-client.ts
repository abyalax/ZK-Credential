import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { TestLifecycle } from './lifecycle.js';

export const startLoopbackServer = async (
  app: { listen(port: number, host: string, callback: () => void): Server },
  lifecycle: TestLifecycle,
) => {
  const server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, '127.0.0.1', () => resolve(listening));
  });
  lifecycle.track({
    close: () => new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve()))),
  });
  const { port } = server.address() as AddressInfo;
  return { server, base: `http://127.0.0.1:${port}` };
};

export const httpJson = async <T>(base: string, method: string, path: string, body?: unknown): Promise<T> => {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path} returned HTTP ${response.status}: ${text}`);
  return JSON.parse(text) as T;
};

export const postValidRun = (base: string): Promise<Response> =>
  fetch(`${base}/api/runs`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ configuration: 'B4', scenarioId: 'valid-accepted' }),
  });
