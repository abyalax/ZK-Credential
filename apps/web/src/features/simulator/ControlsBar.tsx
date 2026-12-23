import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { Play, SkipForward, Square } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CATEGORY_LABEL, CONFIGURATIONS, type ConfigurationId, groupByCategory, isApplicable } from '@/domain';
import { Button } from '@/ui/components/button';
import { Label } from '@/ui/components/label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from '@/ui/components/select';
import { Switch } from '@/ui/components/switch';
import {
  configurationAtom,
  nextStepAtom,
  playbackAtom,
  runAtom,
  scenarioIdAtom,
  scenariosAtom,
  setPlaybackModeAtom,
  startRunAtom,
  stopRunAtom,
} from './model';

export function ControlsBar() {
  const { t } = useTranslation();
  const [configuration, setConfiguration] = useAtom(configurationAtom);
  const [scenarioId, setScenarioId] = useAtom(scenarioIdAtom);
  const scenarios = useAtomValue(scenariosAtom);
  const run = useAtomValue(runAtom);
  const playback = useAtomValue(playbackAtom);
  const start = useSetAtom(startRunAtom);
  const stop = useSetAtom(stopRunAtom);
  const next = useSetAtom(nextStepAtom);
  const setMode = useSetAtom(setPlaybackModeAtom);
  const running = run.status === 'running';
  const stepping = playback.mode === 'step';

  const changeConfiguration = (value: string) => {
    const id = value as ConfigurationId;
    setConfiguration(id);
    const current = scenarios.find((scenario) => scenario.id === scenarioId);
    if (current && !isApplicable(current, id)) setScenarioId('valid-accepted');
  };

  return (
    <div className="flex flex-wrap items-end gap-4 rounded-lg border bg-card p-4">
      <div className="grid gap-1.5 flex-1 sm:w-96">
        <Label>{t('simulator.controls.configuration')}</Label>
        <Select value={configuration} onValueChange={changeConfiguration} disabled={running}>
          <SelectTrigger aria-label={t('simulator.controls.configuration')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CONFIGURATIONS.map(({ id, label }) => (
              <SelectItem key={id} value={id}>
                {id} · {label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="grid gap-1.5 flex-1 sm:w-96">
        <Label>{t('simulator.controls.scenario')}</Label>
        <Select value={scenarioId} onValueChange={setScenarioId} disabled={running}>
          <SelectTrigger aria-label={t('simulator.controls.scenario')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {groupByCategory(scenarios).map(([category, list]) => (
              <SelectGroup key={category}>
                <SelectLabel>{CATEGORY_LABEL[category]}</SelectLabel>
                {list.map((scenario) => (
                  <SelectItem key={scenario.id} value={scenario.id} disabled={!isApplicable(scenario, configuration)}>
                    {scenario.title}
                  </SelectItem>
                ))}
              </SelectGroup>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="flex items-center gap-2 pb-1.5">
        <Switch id="step-mode" checked={stepping} onCheckedChange={(checked) => setMode(checked ? 'step' : 'auto')} />
        <Label htmlFor="step-mode">{t('simulator.controls.stepByStep')}</Label>
      </div>
      <div className="ml-auto flex gap-2">
        {stepping && (
          <Button variant="outline" onClick={() => next()} disabled={playback.pending.length === 0}>
            <SkipForward /> {t('simulator.controls.nextStep')}
          </Button>
        )}
        {running ? (
          <Button variant="destructive" onClick={() => stop()}>
            <Square /> {t('simulator.controls.stop')}
          </Button>
        ) : (
          <Button onClick={() => start()} disabled={scenarios.length === 0}>
            <Play /> {t('simulator.controls.run')}
          </Button>
        )}
      </div>
    </div>
  );
}
