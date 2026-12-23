import { atom } from 'jotai';
import type { SessionUser } from '@/application';

export interface SessionState {
  readonly user: SessionUser | null;
  readonly loading: boolean;
  readonly error: string | null;
}

const INITIAL_STATE: SessionState = {
  user: null,
  loading: false,
  error: null,
};

export const sessionAtom = atom<SessionState>(INITIAL_STATE);

export const isAuthenticatedAtom = atom((get) => get(sessionAtom).user !== null);

export const userRoleAtom = atom((get) => get(sessionAtom).user?.role ?? null);
