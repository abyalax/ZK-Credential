import { useSetAtom } from 'jotai';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/ui/components/tabs';
import { PageHeader } from '../shared/PageHeader';
import { ComparePanel } from './ComparePanel';
import { ControlsBar } from './ControlsBar';
import { EventLog } from './EventLog';
import { FlowCanvas } from './FlowCanvas';
import { KnowledgePanel } from './KnowledgePanel';
import { loadScenariosAtom, stopRunAtom } from './model';
import { OutcomeBanner } from './OutcomeBanner';

export function SimulatorPage() {
  const { t } = useTranslation();
  const load = useSetAtom(loadScenariosAtom);
  const stop = useSetAtom(stopRunAtom);
  useEffect(() => {
    load().catch((error: unknown) => {
      console.error('Failed to load scenarios:', error);
    });

    return () => stop();
  }, [load, stop]);

  return (
    <div className="grid gap-6">
      <PageHeader title={t('pages.simulator.title')} description={t('pages.simulator.description')} />
      <ControlsBar />
      <OutcomeBanner />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <FlowCanvas />
        <Tabs defaultValue="log" className="rounded-lg border bg-card p-4">
          <TabsList>
            <TabsTrigger value="log">{t('simulator.tabs.steps')}</TabsTrigger>
            <TabsTrigger value="knowledge">{t('simulator.tabs.knowledge')}</TabsTrigger>
            <TabsTrigger value="compare">{t('simulator.tabs.compare')}</TabsTrigger>
          </TabsList>
          <TabsContent value="log">
            <EventLog />
          </TabsContent>
          <TabsContent value="knowledge">
            <KnowledgePanel />
          </TabsContent>
          <TabsContent value="compare">
            <ComparePanel />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
