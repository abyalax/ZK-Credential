import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';

const explain = (code: string, t: (key: string) => string): string => {
  if (code.startsWith('RECORDINGS_')) return t('startupError.noRecordings');
  if (code.startsWith('FEATURES_')) return t('startupError.badFeatures');
  return code;
};

/** Shown when the container cannot be built (replay recordings missing or broken) or the feature flags cannot be loaded. */
export function StartupError({ message }: { readonly message: string }) {
  const { t } = useTranslation();
  return (
    <main className="mx-auto grid max-w-2xl gap-4 px-6 py-16">
      <Alert variant="rejected">
        <TriangleAlert />
        <AlertTitle>{t('startupError.title')}</AlertTitle>
        <AlertDescription>
          {explain(message, t)} <code className="font-mono text-xs">{message}</code>
        </AlertDescription>
      </Alert>
      <p className="text-sm text-muted-foreground">
        <a className="font-medium underline underline-offset-4" href="?mode=http#/simulator">
          {t('startupError.tryLive')}
        </a>{' '}
        {t('startupError.or')}{' '}
        <a className="font-medium underline underline-offset-4" href="?mode=mock#/simulator">
          {t('startupError.mockMode')}
        </a>
        .
      </p>
    </main>
  );
}
