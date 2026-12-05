import type { Express } from 'express';

interface Layer {
  readonly rawPath?: string;
  readonly route?: { readonly path: string; readonly methods: Readonly<Record<string, boolean>> };
  readonly handle?: { readonly stack?: readonly Layer[] };
}

const walk = (stack: readonly Layer[], prefix: string): string[] =>
  stack.flatMap((layer) => {
    if (layer.route) {
      return Object.keys(layer.route.methods).map((method) => `${method.toUpperCase()} ${prefix}${layer.route?.path}`);
    }
    if (!layer.handle?.stack) return [];
    // A mounted router: `rawPath` is its mount point ('/' when mounted without one).
    const mount = layer.rawPath && layer.rawPath !== '/' ? layer.rawPath : '';
    return walk(layer.handle.stack, `${prefix}${mount}`);
  });

/** Every `METHOD /path` registered on the Express app, read from the router stack. */
export const listRoutes = (app: Express): readonly string[] => {
  const router = (app as unknown as { router: { stack: readonly Layer[] } }).router;
  return walk(router.stack, '');
};
