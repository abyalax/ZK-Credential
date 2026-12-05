import { useAtomValue, useSetAtom } from 'jotai';
import { useTranslation } from 'react-i18next';
import type { ChallengeStatus } from '@/domain';
import { formatCountdown, shorten } from '@/shared';
import { Badge } from '@/ui/components/badge';
import { Button } from '@/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { useNow } from '../shared/hooks';
import { CHALLENGE_TTL_MS, challengesAtom, issueChallengeAtom } from './model';

const STATUS: Record<ChallengeStatus, { label: string; variant: 'running' | 'accepted' | 'pending' }> = {
  issued: { label: 'verifier.challengeCard.status.issued', variant: 'running' },
  consumed: { label: 'verifier.challengeCard.status.consumed', variant: 'accepted' },
  expired: { label: 'verifier.challengeCard.status.expired', variant: 'pending' },
};

export function ChallengeCard() {
  const { t } = useTranslation();
  const challenges = useAtomValue(challengesAtom);
  const issue = useSetAtom(issueChallengeAtom);
  const now = useNow();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('verifier.challengeCard.title')}</CardTitle>
        <CardDescription>{t('verifier.challengeCard.description', { minutes: CHALLENGE_TTL_MS / 60000 })}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3">
        <Button onClick={() => issue()}>{t('verifier.challengeCard.createChallenge')}</Button>
        {challenges.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('verifier.challengeCard.noChallenge')}</p>
        ) : (
          <ul className="divide-y text-sm">
            {challenges.map((challenge) => {
              const expired = challenge.status === 'issued' && challenge.expiresAt <= now;
              const status = STATUS[expired ? 'expired' : challenge.status];
              return (
                <li key={challenge.value} className="flex items-center justify-between gap-3 py-2">
                  <code className="font-mono text-xs">{shorten(challenge.value, 10, 6)}</code>
                  <span className="flex items-center gap-2">
                    {challenge.status === 'issued' && !expired && (
                      <span className="tabular-nums text-muted-foreground">{formatCountdown(challenge.expiresAt - now)}</span>
                    )}
                    <Badge variant={status.variant}>{t(status.label)}</Badge>
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
