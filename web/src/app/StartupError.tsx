import { TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';

const explain = (code: string, t: (key: string) => string): string =>
  code.startsWith('RECORDINGS_') ? t('startupError.noRecordings') : code;

/** Shown when the container cannot be built, which only happens in replay mode when the recordings are missing or broken. */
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
