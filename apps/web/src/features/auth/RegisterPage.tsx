import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { LIMITS, registerInSchema, type RegisterIn } from '@researchflow/shared';
import { BrandMark } from '../../app/AppShell.js';
import { Button } from '../../components/ui/Button.js';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/Card.js';
import { FormField } from '../../components/ui/FormField.js';
import { ApiError } from '../../lib/api-client.js';
import { safeNextPath } from '../../lib/navigation.js';
import { useMe, useRegister } from './useAuth.js';

export function RegisterPage() {
  const [searchParams] = useSearchParams();
  const next = safeNextPath(searchParams.get('next'));
  const navigate = useNavigate();
  const me = useMe();
  const register = useRegister();

  const {
    register: registerField,
    handleSubmit,
    formState: { errors },
    setError,
  } = useForm<RegisterIn>({
    resolver: zodResolver(registerInSchema),
    defaultValues: { name: '', email: '', password: '' },
  });

  useEffect(() => {
    if (me.data) void navigate(next, { replace: true });
  }, [me.data, navigate, next]);

  const onSubmit = handleSubmit(async (input) => {
    try {
      await register.mutateAsync(input);
      void navigate(next, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'EMAIL_TAKEN') {
        setError('email', { message: 'An account with this email already exists.' });
      } else {
        setError('root', {
          message: error instanceof ApiError ? error.message : 'Unable to create account.',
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
              <CardTitle className="text-xl">Create your account</CardTitle>
              <p className="text-xs text-ink-500">
                Start organising your research in one workspace
              </p>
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
            <FormField label="Name" error={errors.name?.message} required>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  autoComplete="name"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                  {...registerField('name')}
                />
              )}
            </FormField>
            <FormField label="Email" error={errors.email?.message} required>
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="email"
                  autoComplete="email"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                  {...registerField('email')}
                />
              )}
            </FormField>
            <FormField
              label="Password"
              hint={`${LIMITS.user.passwordMin}–${LIMITS.user.passwordMax} characters`}
              error={errors.password?.message}
              required
            >
              {({ id, describedBy, invalid }) => (
                <input
                  id={id}
                  type="password"
                  autoComplete="new-password"
                  aria-invalid={invalid}
                  aria-describedby={describedBy}
                  className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                  {...registerField('password')}
                />
              )}
            </FormField>
            <Button type="submit" loading={register.isPending} className="w-full">
              Create account
            </Button>
          </form>
          <p className="mt-5 text-xs text-ink-500">
            Already registered?{' '}
            <Link
              to={`/login?next=${encodeURIComponent(next)}`}
              className="font-medium text-brand-700 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
