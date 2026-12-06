import { get, post } from '@/infrastructure/http';

export interface SessionUser {
  readonly id: string;
  readonly username: string;
  readonly role: string;
}

export interface LoginResponse {
  readonly user: SessionUser;
}

export interface AuthGateway {
  readonly login: (username: string, password: string) => Promise<SessionUser>;
  readonly refresh: () => Promise<SessionUser>;
  readonly logout: () => Promise<void>;
  readonly getCurrentUser: () => Promise<SessionUser>;
}

export const createHttpAuthGateway = (baseUrl: string): AuthGateway => ({
  login: async (username, password) => {
    const response = await post<LoginResponse>(`${baseUrl}/api/auth/login`, { username, password });
    return response.user;
  },

  refresh: async () => {
    const response = await post<LoginResponse>(`${baseUrl}/api/auth/refresh`, {});
    return response.user;
  },

  logout: async () => {
    await post(`${baseUrl}/api/auth/logout`, {});
  },

  getCurrentUser: async () => {
    const response = await get<LoginResponse>(`${baseUrl}/api/auth/me`);
    return response.user;
  },
});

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
