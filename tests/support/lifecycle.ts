import { mkdtemp, rm } from 'node:fs/promises';
import type { Server } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach } from 'vitest';

type AsyncCleanup = () => void | Promise<void>;

/** Collects test-owned resources and releases them in reverse creation order. */
export class TestLifecycle {
  readonly #cleanups: AsyncCleanup[] = [];
  #closed = false;

  defer(cleanup: AsyncCleanup): void {
    if (this.#closed) throw new Error('test lifecycle is already closed');
    this.#cleanups.push(cleanup);
  }

  track<T extends { close: () => void | Promise<void> }>(resource: T): T {
    this.defer(() => resource.close());
    return resource;
  }

  trackServer<T extends Server>(server: T): T {
    this.defer(
      () =>
        new Promise<void>((resolve, reject) => {
          server.close((error) => (error ? reject(error) : resolve()));
          server.closeAllConnections();
        }),
    );
    return server;
  }

  async temporaryDirectory(prefix: string): Promise<string> {
    const directory = await mkdtemp(join(tmpdir(), prefix));
    this.defer(() => rm(directory, { recursive: true, force: true }));
    return directory;
  }

  async close(): Promise<void> {
    if (this.#closed) return;
    this.#closed = true;
    const errors: unknown[] = [];
    for (const cleanup of this.#cleanups.reverse()) {
      try {
        await cleanup();
      } catch (error) {
        errors.push(error);
      }
    }
    if (errors.length === 1) throw errors[0];
    if (errors.length > 1) throw new AggregateError(errors, 'test resource cleanup failed');
  }
}

/**
 * Gives every test in the file a fresh lifecycle and temporary directory, cleaned up afterwards.
 * Read the current values through the returned `dir` and `lifecycle` getters.
 */
export const useTemporaryDirectory = (prefix: string) => {
  let lifecycle: TestLifecycle | undefined;
  let directory = '';
  beforeEach(async () => {
    lifecycle = new TestLifecycle();
    directory = await lifecycle.temporaryDirectory(prefix);
  });
  afterEach(async () => lifecycle?.close());
  return {
    get dir() {
      return directory;
    },
    get lifecycle() {
      if (!lifecycle) throw new Error('temporary directory used outside a test');
      return lifecycle;
    },
  };
};
