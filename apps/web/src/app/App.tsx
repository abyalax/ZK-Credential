import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Info, LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import {
  containerAtom,
  featuresAtom,
  HolderPage,
  IssuerPage,
  isAuthenticatedAtom,
  LoginPage,
  SimulatorPage,
  sessionAtom,
  userRoleAtom,
  VerifierPage,
} from '@/features';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';
import { Button } from '@/ui/components/button';
import { LanguageToggle } from '@/ui/components/language-toggle';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/components/select';
import { cn } from '@/ui/lib/cn';
import { DemoLimits } from './DemoLimits';
import { enabledRoutesAtom, type RouteId, routeAtom } from './route';

const PAGES: Record<RouteId, () => ReactNode> = {
  simulator: () => <SimulatorPage />,
  issuer: () => <IssuerPage />,
  holder: () => <HolderPage />,
  verifier: () => <VerifierPage />,
};

// P13: Role-based route filtering
const ROLE_ROUTES: Record<string, readonly RouteId[]> = {
  admin: ['issuer', 'holder', 'verifier'],
  issuer: ['issuer'],
  holder: ['holder'],
  verifier: ['verifier'],
};

function CurrentRoleBadge() {
  const { t } = useTranslation();
  const userRole = useAtomValue(userRoleAtom);
  const container = useAtomValue(containerAtom);
  const [route, setRoute] = useAtom(routeAtom);

  if (!(container?.auth && userRole)) return null;

  if (userRole === 'admin') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-sm text-muted-foreground">{t('nav.currentRole')}:</span>
        <Select value={route} onValueChange={(value) => setRoute(value as RouteId)}>
          <SelectTrigger className="h-8 w-[140px] text-sm">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="simulator">{t('pages.simulator.title')}</SelectItem>
            <SelectItem value="issuer">{t('pages.issuer.title')}</SelectItem>
            <SelectItem value="holder">{t('pages.holder.title')}</SelectItem>
            <SelectItem value="verifier">{t('pages.verifier.title')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-md bg-muted text-sm font-medium">
      <span className="text-muted-foreground">{t('nav.currentRole')}:</span>
      <span className="text-foreground capitalize">{userRole}</span>
    </div>
  );
}

function Nav() {
  const { t } = useTranslation();
  const [route, setRoute] = useAtom(routeAtom);
  const routes = useAtomValue(enabledRoutesAtom);
  const userRole = useAtomValue(userRoleAtom);
  const container = useAtomValue(containerAtom);

  // P13: When auth is enabled and user is authenticated, hide role toggle tabs
  const isAuthEnabledWithUser = container?.auth && userRole;
  const roleFilteredRoutes = isAuthEnabledWithUser
    ? routes.filter((item) => item.group === 'mode' || ROLE_ROUTES[userRole]?.includes(item.id))
    : routes;

  const link = (id: RouteId, label: string) => (
    <button
      key={id}
      type="button"
      aria-current={route === id ? 'page' : undefined}
      onClick={() => setRoute(id)}
      className={cn(
        'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
        route === id ? 'bg-primary text-primary-foreground' : 'hover:bg-accent',
      )}
    >
      {label}
    </button>
  );

  const modes = roleFilteredRoutes.filter((item) => item.group === 'mode');
  const roles = roleFilteredRoutes.filter((item) => item.group === 'role');

  return (
    <nav aria-label={t('nav.ariaLabel')} className="flex flex-wrap items-center gap-1">
      {modes.map((item) => link(item.id, t(`pages.${item.id}.title`)))}
      {!isAuthEnabledWithUser && roles.length > 0 && (
        <>
          {modes.length > 0 && <span className="mx-2 h-5 w-px bg-border" aria-hidden />}
          <span className="mr-1 text-sm text-muted-foreground">{t('nav.tryYourself')}</span>
          {roles.map((item) => link(item.id, t(`pages.${item.id}.title`)))}
        </>
      )}
    </nav>
  );
}

function NoPages() {
  const { t } = useTranslation();
  return (
    <Alert variant="pending">
      <Info />
      <AlertTitle>{t('nav.noPagesTitle')}</AlertTitle>
      <AlertDescription>{t('nav.noPagesDescription')}</AlertDescription>
    </Alert>
  );
}

function AuthHeader() {
  const { t } = useTranslation();
  const container = useAtomValue(containerAtom);
  const isAuthenticated = useAtomValue(isAuthenticatedAtom);
  const setSession = useSetAtom(sessionAtom);

  const handleLogout = async () => {
    if (container?.auth) {
      await container.auth.logout();
      setSession({ user: null, loading: false, error: null });
    }
  };

  if (!(container?.auth && isAuthenticated)) return null;

  return (
    <Button variant="ghost" size="sm" onClick={handleLogout}>
      <LogOut className="mr-2 h-4 w-4" />
      {t('auth.logout')}
    </Button>
  );
}

export function App() {
  const [route, setRoute] = useAtom(routeAtom);
  const container = useAtomValue(containerAtom);
  const features = useAtomValue(featuresAtom);
  const isAuthenticated = useAtomValue(isAuthenticatedAtom);
  const userRole = useAtomValue(userRoleAtom);
  const _enabledRoutes = useAtomValue(enabledRoutesAtom);

  // P13: Show login page when auth is enabled and user is not authenticated (in http mode only)
  const showLogin = container?.mode === 'http' && features?.auth && !isAuthenticated;

  // Route guard: redirect if user tries to access a page they don't have permission for
  useEffect(() => {
    if (!showLogin && isAuthenticated && userRole && route) {
      const allowedRoutes = ROLE_ROUTES[userRole] || [];
      // Allow simulator for all roles
      const isAllowed = route === 'simulator' || allowedRoutes.includes(route);

      if (!isAllowed) {
        // Redirect to the first allowed route for this role
        const defaultRoute = allowedRoutes[0] || 'simulator';
        setRoute(defaultRoute);
      }
    }
  }, [showLogin, isAuthenticated, userRole, route, setRoute]);

  // `routeAtom` already holds the enabled routes only: a replay has no role pages and a disabled feature has no route.
  const page = route;
  // The simulator canvas benefits from the extra width; the role pages stay at a readable form width.
  const width = page === 'simulator' ? 'max-w-[100rem]' : 'max-w-7xl';

  const renderPage = () => {
    if (showLogin) return <LoginPage />;
    if (page) return PAGES[page]();
    return <NoPages />;
  };

  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className={cn('mx-auto flex flex-wrap items-center justify-between gap-3 px-6 py-3', width)}>
          <span className="font-serif text-xl font-semibold">ZK-Credential</span>
          <div className="flex items-center gap-3">
            {showLogin ? (
              <LanguageToggle />
            ) : (
              <>
                <Nav />
                <CurrentRoleBadge />
                <AuthHeader />
                <LanguageToggle />
              </>
            )}
          </div>
        </div>
      </header>
      <main className={cn('mx-auto grid gap-6 px-6 py-8', width)}>
        {renderPage()}
        {container && <DemoLimits container={container} />}
      </main>
    </div>
  );
}
