import { useSetAtom } from 'jotai';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DiplomaVerdict } from '@/application';
import { formatGpa } from '@/shared';
import { Badge } from '@/ui/components/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { Input } from '@/ui/components/input';
import { verifyDiplomaAtom } from './model';

export function DiplomaCard() {
  const { t } = useTranslation();
  const verify = useSetAtom(verifyDiplomaAtom);
  const [verdict, setVerdict] = useState<DiplomaVerdict>();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('verifier.diplomaCard.title')}</CardTitle>
        <CardDescription>{t('verifier.diplomaCard.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <Input
          type="file"
          accept="application/pdf"
          aria-label={t('verifier.diplomaCard.title')}
          onChange={async (event) => {
            const file = event.target.files?.[0];
            // Reset so picking the same file again re-runs the check.
            event.target.value = '';
            if (!file) return;
            setVerdict(undefined);
            setVerdict(await verify(file));
          }}
        />
        {verdict ? (
          <div role="status" className="grid gap-1">
            <Badge variant={verdict.valid ? 'accepted' : 'pending'}>
              {verdict.valid ? t('verifier.diplomaCard.valid') : t('verifier.diplomaCard.invalid', { reason: verdict.reason })}
            </Badge>
            {verdict.valid ? (
              <p>
                {verdict.fullName} · {verdict.studentNumber} · {verdict.degree} · {verdict.graduationDate} ·{' '}
                {formatGpa(verdict.gpa)} · {verdict.issuer}
              </p>
            ) : null}
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
