import { useAtomValue, useSetAtom } from 'jotai';
import { AlertCircle } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { routeAtom } from '@/app/route';
import { containerAtom, sessionAtom } from '@/features';
import { Alert, AlertDescription, AlertTitle } from '@/ui/components/alert';
import { Button } from '@/ui/components/button';
import { Input } from '@/ui/components/input';
import { Label } from '@/ui/components/label';

const roleRouteMap: Record<string, 'issuer' | 'holder' | 'verifier' | 'simulator'> = {
  admin: 'simulator',
  issuer: 'issuer',
  holder: 'holder',
  verifier: 'verifier',
};

export function LoginPage() {
  const { t } = useTranslation();
  const container = useAtomValue(containerAtom);
  const setSession = useSetAtom(sessionAtom);
  const setRoute = useSetAtom(routeAtom);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.SyntheticEvent) => {
    e.preventDefault();
    if (!container?.auth) {
      return;
    }

    setLoading(true);
    setError(null);
    setSession({ user: null, loading: true, error: null });

    try {
      const user = await container.auth.login(username, password);
      setSession({ user, loading: false, error: null });
      // Redirect to role-specific page after successful login
      if (user.role) {
        setRoute(roleRouteMap[user.role] || 'simulator');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'LOGIN_FAILED';
      setError(message);
      setSession({ user: null, loading: false, error: message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
      <div className="w-full max-w-md space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-3xl font-serif font-semibold">ZK-Credential</h1>
          <p className="text-muted-foreground">{t('auth.loginTitle')}</p>
        </div>

        {error && (
          <Alert variant="rejected">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>{t('auth.error')}</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">{t('auth.username')}</Label>
            <Input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">{t('auth.password')}</Label>
            <Input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            {loading ? t('auth.loggingIn') : t('auth.login')}
          </Button>
        </form>
      </div>
    </div>
  );
}
