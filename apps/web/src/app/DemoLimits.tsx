import { Info } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Container } from '@/application';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';

const LINK = 'font-medium underline underline-offset-4';

function MockBanner() {
  const { t } = useTranslation();
  return (
    <Alert variant="pending">
      <Info />
      <AlertTitle>{t('demoLimits.mockMode')}</AlertTitle>
      <AlertDescription>{t('demoLimits.mockDescription')}</AlertDescription>
    </Alert>
  );
}

const recordedOn = (iso: string | undefined): string =>
  iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso).toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })
    : 'tanggal tidak diketahui';

function ReplayBanner({ recordedAt }: { readonly recordedAt: string | undefined }) {
  const { t } = useTranslation();
  return (
    <Alert variant="pending">
      <Info />
      <AlertTitle>{t('demoLimits.replayMode')}</AlertTitle>
      <AlertDescription>
        {t('demoLimits.replayDescription', { date: recordedOn(recordedAt) })}{' '}
        <a className={LINK} href="?mode=http#/simulator">
          {t('demoLimits.backToLive')}
        </a>
      </AlertDescription>
    </Alert>
  );
}

function LiveFallback() {
  const { t } = useTranslation();
  return (
    <p className="text-sm text-muted-foreground">
      {t('demoLimits.liveFallback')}{' '}
      <a className={LINK} href="?mode=replay#/simulator">
        {t('demoLimits.openBackup')}
      </a>
      .
    </p>
  );
}

/** The limits that ui-demo.md requires to be stated in the UI, plus the way to the backup when the live demo fails. */
export function DemoLimits({ container }: { readonly container: Container }) {
  const { t } = useTranslation();
  return (
    <div className="grid gap-3">
      {container.mode === 'mock' && <MockBanner />}
      {container.mode === 'replay' && <ReplayBanner recordedAt={container.recordedAt} />}
      {container.mode === 'http' && <LiveFallback />}
      <details className="rounded-lg border bg-card px-4 py-3 text-sm">
        <summary className="cursor-pointer font-medium">{t('demoLimits.limitations')}</summary>
        <ul className="mt-2 grid list-disc gap-1 pl-5 text-muted-foreground">
          <li>{t('demoLimits.limit1')}</li>
          <li>{t('demoLimits.limit2')}</li>
          <li>{t('demoLimits.limit3')}</li>
          <li>{t('demoLimits.limit4')}</li>
          <li>{t('demoLimits.limit5')}</li>
        </ul>
      </details>
    </div>
  );
}
