import { useSetAtom } from 'jotai';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { usePolling } from '../shared/hooks';
import { PageHeader } from '../shared/PageHeader';
import { ChallengeCard } from './ChallengeCard';
import { DiplomaCard } from './DiplomaCard';
import { refreshVerifierAtom } from './model';
import { PolicyCard, PresentationCard } from './PresentationCard';

export function VerifierPage() {
  const { t } = useTranslation();
  const refresh = useSetAtom(refreshVerifierAtom);
  usePolling(useCallback(() => refresh(), [refresh]));
  return (
    <div className="grid gap-6">
      <PageHeader title={t('pages.verifier.title')} description={t('pages.verifier.description')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-6">
          <PolicyCard />
          <ChallengeCard />
          <DiplomaCard />
        </div>
        <PresentationCard />
      </div>
    </div>
  );
}
