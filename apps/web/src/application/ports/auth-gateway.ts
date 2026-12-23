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
