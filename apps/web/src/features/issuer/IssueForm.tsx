import { useAtomValue, useSetAtom } from 'jotai';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { parseGpa } from '@/shared';
import { Button } from '@/ui/components/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/ui/components/card';
import { Input } from '@/ui/components/input';
import { Label } from '@/ui/components/label';
import { issueCredentialAtom, issueStateAtom } from './model';

const field = (id: string, label: string, props: React.ComponentProps<typeof Input>) => (
  <div className="grid gap-1.5">
    <Label htmlFor={id}>{label}</Label>
    <Input id={id} name={id} {...props} />
  </div>
);

export function IssueForm() {
  const { t } = useTranslation();
  const issue = useSetAtom(issueCredentialAtom);
  const state = useAtomValue(issueStateAtom);
  const [values, setValues] = useState({
    studentNumber: '2210001',
    fullName: 'Test Student',
    degree: 'S1 Teknik Komputer',
    graduationDate: '2026-08-01',
    gpa: '3.75',
  });
  const set = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setValues((previous) => ({ ...previous, [key]: event.target.value }));

  const submit = async (event: React.SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    await issue({ ...values, gpa: parseGpa(values.gpa) ?? Number.NaN });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('issuer.issueForm.title')}</CardTitle>
        <CardDescription>{t('issuer.issueForm.description')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3">
          {field('studentNumber', t('issuer.issueForm.studentNumber'), {
            value: values.studentNumber,
            onChange: set('studentNumber'),
          })}
          {field('fullName', t('issuer.issueForm.fullName'), { value: values.fullName, onChange: set('fullName') })}
          {field('degree', t('issuer.issueForm.degree'), { value: values.degree, onChange: set('degree') })}
          <div className="grid grid-cols-2 gap-3">
            {field('graduationDate', t('issuer.issueForm.graduationDate'), {
              type: 'date',
              value: values.graduationDate,
              onChange: set('graduationDate'),
            })}
            {field('gpa', t('issuer.issueForm.gpa'), {
              type: 'number',
              step: '0.01',
              min: '0',
              max: '4',
              value: values.gpa,
              onChange: set('gpa'),
            })}
          </div>
          <Button type="submit" disabled={state.status === 'loading'}>
            {state.status === 'loading' ? t('issuer.issueForm.signing') : t('issuer.issueForm.issueCredential')}
          </Button>
          {state.status === 'error' && <p className="text-sm text-rejected">{state.message}</p>}
          {state.status === 'done' && (
            <p className="text-sm text-accepted">{t('issuer.issueForm.issued', { id: state.value.id })}</p>
          )}
        </form>
      </CardContent>
    </Card>
  );
}
