import { useAtomValue, useSetAtom } from 'jotai';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { formatGpa, shorten } from '@/shared';
import { Badge } from '@/ui/components/badge';
import { Button } from '@/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { downloadDiplomaAtom, issuedAtom, issuerProfileAtom } from './model';

export function IssuerProfileCard() {
  const { t } = useTranslation();
  const profile = useAtomValue(issuerProfileAtom);
  return (
    <Card>
      <CardHeader>
        <CardTitle>{profile?.name ?? t('issuer.profileCard.title')}</CardTitle>
        <CardDescription>{t('issuer.profileCard.description')}</CardDescription>
      </CardHeader>
      <CardContent className="grid gap-2 text-sm">
        {profile ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t('issuer.profileCard.id')}</span>
              <span>{profile.id}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t('issuer.profileCard.publicKey')}</span>
              <code className="font-mono text-xs">{shorten(profile.publicKey, 10, 8)}</code>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-muted-foreground">{t('issuer.profileCard.registration')}</span>
              <Badge variant={profile.registered ? 'accepted' : 'pending'}>
                {profile.registered ? t('issuer.profileCard.registered') : t('issuer.profileCard.notRegistered')}
              </Badge>
            </div>
          </>
        ) : (
          <p className="text-muted-foreground">{t('issuer.profileCard.loading')}</p>
        )}
      </CardContent>
    </Card>
  );
}

export function IssuedList() {
  const { t } = useTranslation();
  const issued = useAtomValue(issuedAtom);
  const download = useSetAtom(downloadDiplomaAtom);
  const [error, setError] = useState<string>();
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('issuer.issuedList.title')}</CardTitle>
      </CardHeader>
      <CardContent>
        {issued.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('issuer.issuedList.empty')}</p>
        ) : (
          <ul className="divide-y text-sm">
            {issued.map((credential) => (
              <li key={credential.id} className="flex items-center justify-between gap-3 py-2">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{credential.fullName}</span>
                  <span className="text-muted-foreground"> · {credential.studentNumber}</span>
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-serif text-base font-semibold">{formatGpa(credential.gpa)}</span>
                  <Button variant="outline" size="sm" onClick={async () => setError(await download(credential.id))}>
                    {t('issuer.issuedList.download')}
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
        {error ? (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {t('issuer.issuedList.downloadFailed', { reason: error })}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}
