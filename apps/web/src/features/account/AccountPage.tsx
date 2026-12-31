import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import {
  passwordInSchema,
  profileInSchema,
  type Me,
  type PasswordIn,
  type ProfileIn,
} from '@researchflow/shared';
import { useToast } from '../../components/ui/Toast.js';
import { Button } from '../../components/ui/Button.js';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '../../components/ui/Card.js';
import { ConflictBanner } from '../../components/ui/ConflictBanner.js';
import { FormField } from '../../components/ui/FormField.js';
import { PageHeader } from '../../components/ui/PageHeader.js';
import { ApiError } from '../../lib/api-client.js';
import { useChangePassword, useLogout, useMe, useUpdateProfile } from '../auth/useAuth.js';

/** SCR-004: profile form, password form and logout (FR-003, 005, 006). */
export function AccountPage() {
  const me = useMe();
  const updateProfile = useUpdateProfile();
  const changePassword = useChangePassword();
  const logout = useLogout();
  const { showToast } = useToast();

  const profileForm = useForm<ProfileIn>({
    resolver: zodResolver(profileInSchema),
    defaultValues: { name: '', affiliation: '', version: 1 },
  });
  const passwordForm = useForm<PasswordIn>({
    resolver: zodResolver(passwordInSchema),
    defaultValues: { currentPassword: '', newPassword: '' },
  });

  useEffect(() => {
    if (me.data) {
      profileForm.reset({
        name: me.data.name,
        affiliation: me.data.affiliation ?? '',
        version: me.data.version,
      });
    }
  }, [me.data, profileForm]);

  const onProfileSubmit = profileForm.handleSubmit(async (input) => {
    try {
      await updateProfile.mutateAsync(input);
      showToast('Profile saved.', 'success');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VERSION_CONFLICT') {
        profileForm.setError('root', { message: 'version-conflict' });
      } else {
        profileForm.setError('root', {
          message: error instanceof ApiError ? error.message : 'Unable to save profile.',
        });
      }
    }
  });

  const onPasswordSubmit = passwordForm.handleSubmit(async (input) => {
    try {
      await changePassword.mutateAsync(input);
      passwordForm.reset({ currentPassword: '', newPassword: '' });
      showToast('Password changed. Other sessions were signed out.', 'success');
    } catch (error) {
      passwordForm.setError('root', {
        message: error instanceof ApiError ? error.message : 'Unable to change password.',
      });
    }
  });

  const profileError = profileForm.formState.errors.root?.message;
  const currentProfile: Me | undefined = me.data;

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        eyebrow="Account"
        title="Your profile and security"
        description="Manage how you appear to collaborators and rotate your password."
        actions={
          <Button variant="secondary" onClick={() => logout.mutate()} loading={logout.isPending}>
            Log out
          </Button>
        }
      />

      <div className="space-y-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Profile</CardTitle>
              <CardDescription>
                Email is your sign-in identity and cannot be changed.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {profileError === 'version-conflict' ? (
              <div className="mb-4">
                <ConflictBanner
                  onReload={() => {
                    profileForm.clearErrors('root');
                    void me.refetch();
                  }}
                  unsavedText={JSON.stringify(profileForm.getValues(), null, 2)}
                />
              </div>
            ) : profileError ? (
              <p role="alert" className="mb-4 text-sm text-danger-600">
                {profileError}
              </p>
            ) : null}

            <form
              onSubmit={(event) => {
                void onProfileSubmit(event);
              }}
              noValidate
              className="space-y-4"
            >
              <FormField label="Email">
                {({ id }) => (
                  <input
                    id={id}
                    type="email"
                    readOnly
                    value={currentProfile?.email ?? ''}
                    className="w-full rounded-lg border border-paper-200 bg-paper-50 px-3 py-2 text-sm text-ink-500"
                  />
                )}
              </FormField>
              <FormField label="Name" error={profileForm.formState.errors.name?.message} required>
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                    {...profileForm.register('name')}
                  />
                )}
              </FormField>
              <FormField
                label="Affiliation"
                hint="Institution, lab or team (optional)"
                error={profileForm.formState.errors.affiliation?.message}
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                    {...profileForm.register('affiliation')}
                  />
                )}
              </FormField>
              <Button type="submit" loading={updateProfile.isPending} disabled={!currentProfile}>
                Save profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Change password</CardTitle>
              <CardDescription>
                Requires your current password. All other sessions are revoked.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            {passwordForm.formState.errors.root && (
              <p role="alert" className="mb-4 text-sm text-danger-600">
                {passwordForm.formState.errors.root.message}
              </p>
            )}
            <form
              onSubmit={(event) => {
                void onPasswordSubmit(event);
              }}
              noValidate
              className="space-y-4"
            >
              <FormField
                label="Current password"
                error={passwordForm.formState.errors.currentPassword?.message}
                required
              >
                {({ id, describedBy, invalid }) => (
                  <input
                    id={id}
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={invalid}
                    aria-describedby={describedBy}
                    className="w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm"
                    {...passwordForm.register('currentPassword')}
                  />
                )}
              </FormField>
              <FormField
                label="New password"
                hint="10–128 characters"
                error={passwordForm.formState.errors.newPassword?.message}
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
                    {...passwordForm.register('newPassword')}
                  />
                )}
              </FormField>
              <Button type="submit" variant="secondary" loading={changePassword.isPending}>
                Change password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
