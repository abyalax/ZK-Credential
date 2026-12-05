import { useSetAtom } from 'jotai';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { usePolling } from '../shared/hooks';
import { PageHeader } from '../shared/PageHeader';
import { DisclosureCard } from './DisclosureCard';
import { refreshHolderAtom } from './model';
import { ProofCard } from './ProofCard';
import { WalletCard } from './WalletCard';

export function HolderPage() {
  const { t } = useTranslation();
  const refresh = useSetAtom(refreshHolderAtom);
  usePolling(useCallback(() => refresh(), [refresh]));
  return (
    <div className="grid gap-6">
      <PageHeader title={t('pages.holder.title')} description={t('pages.holder.description')} />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="grid content-start gap-6">
          <WalletCard />
          <ProofCard />
        </div>
        <DisclosureCard />
      </div>
    </div>
  );
}
