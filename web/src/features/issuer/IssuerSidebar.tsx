import { useAtomValue } from 'jotai';
import { useTranslation } from 'react-i18next';
import { formatGpa, shorten } from '@/shared';
import { Badge } from '@/ui/components/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { issuedAtom, issuerProfileAtom } from './model';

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
                <span className="font-serif text-base font-semibold">{formatGpa(credential.gpa)}</span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
