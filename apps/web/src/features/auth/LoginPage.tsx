import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { loginInSchema, type LoginIn } from '@researchflow/shared';
import { BrandMark } from '../../app/AppShell.js';
import { Button } from '../../components/ui/Button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card.js';
import { FormField } from '../../components/ui/FormField.js';
import { ApiError } from '../../lib/api-client.js';
import { safeNextPath } from '../../lib/navigation.js';
import { useLogin, useMe } from './useAuth.js';

export function LoginPage() {
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));
  const navigate = useNavigate();
  const me = useMe();
  const login = useLogin();

  const {
    register,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<LoginIn>({
    resolver: zodResolver(loginInSchema),
    defaultValues: { email: '', password: '' },
  });

  useEffect(() => {
    if (me.data) void navigate(next, { replace: true });
  }, [me.data, navigate, next]);

  const onSubmit = handleSubmit(async (input) => {
    try {
      await login.mutateAsync(input);
      void navigate(next, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError('root', { message: 'Invalid email or password.' });
      } else {
        setError('root', {
          message: error instanceof ApiError ? error.message : 'Unable to sign in. Please retry.',
        });
      }
    }
  });

  return (
    <div className="rf-grid-surface flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="flex-col items-start gap-3">
          <div className="flex items-center gap-3">
            <BrandMark className="h-10 w-10" />
            <div>
              <CardTitle className="text-xl">Welcome back</CardTitle>
              <p className="text-xs text-ink-500">Sign in to your ResearchFlow workspace</p>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <form
            onSubmit={(event) => {
              void onSubmit(event);
            }}
            noValidate
            className="space-y-4"
          >
            {errors.root && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger-600"
              >
                {errors.root.message}
              </p>
            )}
            <FormField label="Email" error={errors.email?.message} required>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="email"
                  autoComplete="email"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                  {...register('email')}
                />
              )}
            </FormField>
            <FormField label="Password" error={errors.password?.message} required>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="password"
                  autoComplete="current-password"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                  {...register('password')}
                />
              )}
            </FormField>
            <Button type="submit" loading={login.isPending} className="w-full">
              Sign in
            </Button>
          </form>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-500">
            <Link
              to={`/register?next=${encodeURIComponent(next)}`}
              className="font-medium text-brand-700 hover:underline"
            >
              Create an account
            </Link>
            <span>Forgot password? Contact the administrator</span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
