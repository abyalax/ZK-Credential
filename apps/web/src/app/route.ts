import { atom } from 'jotai';
import { type PageId, resolvePage, visiblePages } from '@/domain';
import { containerAtom, featuresAtom } from '@/features';

export const ROUTES = [
  { id: 'simulator', label: 'Simulator', group: 'mode' },
  { id: 'issuer', label: 'Issuer', group: 'role' },
  { id: 'holder', label: 'Holder', group: 'role' },
  { id: 'verifier', label: 'Verifier', group: 'role' },
] as const satisfies readonly { readonly id: PageId; readonly label: string; readonly group: string }[];
export type RouteId = (typeof ROUTES)[number]['id'];

const parse = (hash: string): RouteId => ROUTES.find((route) => `#/${route.id}` === hash)?.id ?? 'simulator';

const baseAtom = atom<RouteId>(parse(window.location.hash));
baseAtom.onMount = (set) => {
  const listener = () => set(parse(window.location.hash));
  window.addEventListener('hashchange', listener);
  return () => window.removeEventListener('hashchange', listener);
};

/** Routes the nav shows: the enabled features, limited by what the mode can do (a replay has no role pages). */
export const enabledRoutesAtom = atom((get) => {
  const flags = get(featuresAtom);
  const mode = get(containerAtom)?.mode;
  if (!(flags && mode)) return [];
  const visible = visiblePages(flags, mode);
  return ROUTES.filter((route) => visible.includes(route.id));
});

/**
 * Hash routing keeps the simulation a static page: `#/issuer`, `#/holder`, `#/verifier`, `#/simulator`.
 * A hash that points to a disabled route falls back to the first enabled one (`undefined` when none is enabled).
 */
export const routeAtom = atom(
  (get): RouteId | undefined =>
    resolvePage(
      get(baseAtom),
      get(enabledRoutesAtom).map((route) => route.id),
    ),
  (get, set, next: RouteId) => {
    if (!get(enabledRoutesAtom).some((route) => route.id === next)) return;
    window.location.hash = `/${next}`;
    set(baseAtom, next);
  },
);
