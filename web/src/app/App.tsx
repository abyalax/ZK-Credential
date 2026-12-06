import { useAtom, useAtomValue } from 'jotai';
import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { containerAtom, HolderPage, IssuerPage, SimulatorPage, VerifierPage } from '@/features';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';
import { LanguageToggle } from '@/ui/components/language-toggle';
import { cn } from '@/ui/lib/cn';
import { DemoLimits } from './DemoLimits';
import { enabledRoutesAtom, type RouteId, routeAtom } from './route';

const PAGES: Record<RouteId, () => ReactNode> = {
  simulator: () => <SimulatorPage />,
  issuer: () => <IssuerPage />,
  holder: () => <HolderPage />,
  verifier: () => <VerifierPage />,
};

function Nav() {
  const { t } = useTranslation();
  const [route, setRoute] = useAtom(routeAtom);
  const routes = useAtomValue(enabledRoutesAtom);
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
  const modes = routes.filter((item) => item.group === 'mode');
  const roles = routes.filter((item) => item.group === 'role');
  return (
    <nav aria-label={t('nav.ariaLabel')} className="flex flex-wrap items-center gap-1">
      {modes.map((item) => link(item.id, t(`pages.${item.id}.title`)))}
      {roles.length > 0 && (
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

export function App() {
  const route = useAtomValue(routeAtom);
  const container = useAtomValue(containerAtom);
  // `routeAtom` already holds the enabled routes only: a replay has no role pages and a disabled feature has no route.
  const page = route;
  // The simulator canvas benefits from the extra width; the role pages stay at a readable form width.
  const width = page === 'simulator' ? 'max-w-[100rem]' : 'max-w-7xl';
  return (
    <div className="min-h-screen">
      <header className="border-b bg-card">
        <div className={cn('mx-auto flex flex-wrap items-center justify-between gap-3 px-6 py-3', width)}>
          <span className="font-serif text-xl font-semibold">ZK-Credential</span>
          <div className="flex items-center gap-3">
            <Nav />
            <LanguageToggle />
          </div>
        </div>
      </header>
      <main className={cn('mx-auto grid gap-6 px-6 py-8', width)}>
        {page ? PAGES[page]() : <NoPages />}
        {container && <DemoLimits container={container} />}
      </main>
    </div>
  );
}
