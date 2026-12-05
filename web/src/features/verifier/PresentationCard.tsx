import { useAtom, useAtomValue, useSetAtom } from 'jotai';
import { CircleCheck, CircleX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { explainReason } from '@/domain';
import { formatGpa, formatMs, shorten } from '@/shared';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';
import { Badge } from '@/ui/components/badge';
import { Button } from '@/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { Label } from '@/ui/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/components/select';
import { Textarea } from '@/ui/components/textarea';
import { presentationInboxAtom } from '../shared/state';
import { pastedProofAtom, requiredThresholdAtom, resultAtom, VERIFIER_ID, verifyAtom } from './model';

const THRESHOLDS = [200, 250, 300, 350, 375];

export function PolicyCard() {
  const { t } = useTranslation();
  const [threshold, setThreshold] = useAtom(requiredThresholdAtom);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('verifier.policyCard.title')}</CardTitle>
        <CardDescription>{t('verifier.policyCard.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">{t('verifier.policyCard.verifier')}</span>
          <span>{VERIFIER_ID}</span>
        </div>
        <div className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">{t('verifier.policyCard.configuration')}</span>
          <Badge variant="secondary">{t('verifier.policyCard.configLabel')}</Badge>
        </div>
        <div className="grid gap-1.5">
          <Label>{t('verifier.policyCard.minimumGpa')}</Label>
          <Select value={String(threshold)} onValueChange={(value) => setThreshold(Number(value))}>
            <SelectTrigger aria-label={t('verifier.policyCard.minimumGpa')}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {THRESHOLDS.map((value) => (
                <SelectItem key={value} value={String(value)}>
                  IPK ≥ {formatGpa(value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}

export function PresentationCard() {
  const { t } = useTranslation();
  const inbox = useAtomValue(presentationInboxAtom);
  const [pasted, setPasted] = useAtom(pastedProofAtom);
  const verify = useSetAtom(verifyAtom);
  const result = useAtomValue(resultAtom);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('verifier.presentationCard.title')}</CardTitle>
        <CardDescription>{t('verifier.presentationCard.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        {inbox ? (
          <p className="rounded-md border bg-secondary/50 px-3 py-2 text-sm">
            {t('verifier.presentationCard.presentationReceived', {
              gpa: formatGpa(inbox.publicSignals.gpaThreshold),
              challenge: shorten(inbox.publicSignals.challenge, 8, 4),
            })}
          </p>
        ) : (
          <Textarea
            aria-label={t('verifier.presentationCard.ariaLabel')}
            placeholder={t('verifier.presentationCard.placeholder')}
            value={pasted}
            onChange={(event) => setPasted(event.target.value)}
          />
        )}
        <Button disabled={result.status === 'loading'} onClick={() => verify()}>
          {result.status === 'loading'
            ? t('verifier.presentationCard.checking')
            : t('verifier.presentationCard.checkPresentation')}
        </Button>
        {result.status === 'error' && <p className="text-sm text-rejected">{result.message}</p>}
        {result.status === 'done' && (
          <Alert variant={result.value.accepted ? 'accepted' : 'rejected'}>
            {result.value.accepted ? <CircleCheck /> : <CircleX />}
            <AlertTitle>
              {result.value.accepted
                ? t('verifier.presentationCard.accepted')
                : t('verifier.presentationCard.rejected', { reason: result.value.reason })}
            </AlertTitle>
            <AlertDescription>
              {explainReason(result.value.reason)}{' '}
              {t('verifier.presentationCard.checkDuration', { time: formatMs(result.value.durationMs) })}
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
