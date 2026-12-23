import { useAtomValue } from 'jotai';
import { CircleCheck, CircleX, TriangleAlert } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';
import { playbackAtom, runAtom, scenariosAtom } from './model';
import { describeOutcome } from './outcome-text';

const errorText = (message: string, t: (key: string) => string): string =>
  message === 'RUN_IN_PROGRESS' ? t('simulator.outcome.runInProgress') : message;

export function OutcomeBanner() {
  const { t } = useTranslation();
  const run = useAtomValue(runAtom);
  const playback = useAtomValue(playbackAtom);
  const scenarios = useAtomValue(scenariosAtom);

  if (run.status === 'error') {
    return (
      <Alert variant="rejected">
        <TriangleAlert />
        <AlertTitle>{t('simulator.outcome.runFailed')}</AlertTitle>
        <AlertDescription>{errorText(run.message, t)}</AlertDescription>
      </Alert>
    );
  }
  if (run.status !== 'completed' || playback.pending.length > 0) return null;

  const scenario = scenarios.find((item) => item.id === run.summary.scenarioId);
  const view = describeOutcome({ summary: run.summary, scenario, applied: playback.applied });
  return (
    <Alert variant={view.variant}>
      {view.accepted ? <CircleCheck /> : <CircleX />}
      <AlertTitle>{view.title}</AlertTitle>
      <AlertDescription>{view.body}</AlertDescription>
    </Alert>
  );
}
