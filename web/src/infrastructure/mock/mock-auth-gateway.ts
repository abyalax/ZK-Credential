import type { AuthGateway } from '@/application';

/**
 * Static auth gateway for mock and replay modes.
 * Authentication is not available in these modes, so all methods throw or are no-ops.
 */
export const createStaticAuthGateway = (): AuthGateway => ({
  login: async () => {
    throw new Error('Authentication not available in this mode');
  },
  refresh: async () => {
    throw new Error('Authentication not available in this mode');
  },
  logout: async () => {
    // No-op in mock/replay mode
  },
  getCurrentUser: async () => {
    throw new Error('Authentication not available in this mode');
  },
});
