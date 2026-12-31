import { useEffect } from 'react';
import { useForm, type FieldErrors, type UseFormRegister } from 'react-hook-form';
import {
  projectInSchema,
  projectPatchSchema,
  type Project,
  type ProjectIn,
  type ProjectPatch,
} from '@researchflow/shared';
import { Button } from '../../components/ui/Button.js';
import { ConflictBanner } from '../../components/ui/ConflictBanner.js';
import { FormField } from '../../components/ui/FormField.js';
import type { ApiError } from '../../lib/api-client.js';

interface FormValues {
  title: string;
  description: string;
  researchArea: string;
  startDate: string;
  targetDate: string;
}

const INPUT_CLASS = 'w-full rounded-lg border border-paper-200 bg-white px-3 py-2 text-sm';

function optional(value: string): string | undefined {
  return value.trim().length > 0 ? value : undefined;
}

function Fields({
  register,
  errors,
}: {
  register: UseFormRegister<FormValues>;
  errors: FieldErrors<FormValues>;
}) {
  return (
    <div className="space-y-4">
      <FormField label="Project title" error={errors.title?.message} required>
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            placeholder="e.g. Neural Architecture Search Review"
            {...register('title')}
          />
        )}
      </FormField>
      <FormField label="Description" error={errors.description?.message}>
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            rows={3}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            {...register('description')}
          />
        )}
      </FormField>
      <FormField label="Research area" error={errors.researchArea?.message}>
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={INPUT_CLASS}
            placeholder="e.g. Computer Vision"
            {...register('researchArea')}
          />
        )}
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Start date" error={errors.startDate?.message}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              type="date"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              {...register('startDate')}
            />
          )}
        </FormField>
        <FormField label="Target date" error={errors.targetDate?.message}>
          {({ id, describedBy, invalid }) => (
            <input
              id={id}
              type="date"
              aria-invalid={invalid}
              aria-describedby={describedBy}
              className={INPUT_CLASS}
              {...register('targetDate')}
            />
          )}
        </FormField>
      </div>
    </div>
  );
}

export function ProjectCreateForm({
  onSubmit,
  onCancel,
  pending,
  error,
}: {
  onSubmit: (input: ProjectIn) => void;
  onCancel: () => void;
  pending: boolean;
  error: ApiError | null;
}) {
  const form = useForm<FormValues>({
    defaultValues: { title: '', description: '', researchArea: '', startDate: '', targetDate: '' },
  });

  const submit = form.handleSubmit((values) => {
    const candidate: ProjectIn = {
      title: values.title,
      ...(optional(values.description) ? { description: optional(values.description) } : {}),
      ...(optional(values.researchArea) ? { researchArea: optional(values.researchArea) } : {}),
      ...(optional(values.startDate) ? { startDate: optional(values.startDate) } : {}),
      ...(optional(values.targetDate) ? { targetDate: optional(values.targetDate) } : {}),
    };
    const parsed = projectInSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && field in values) {
          form.setError(field as keyof FormValues, { message: issue.message });
        }
      }
      return;
    }
    onSubmit(parsed.data);
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void submit(event);
      }}
      className="space-y-5"
    >
      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger-600"
        >
          {error.message}
        </p>
      )}
      <Fields register={form.register} errors={form.formState.errors} />
      <div className="flex justify-end gap-2 border-t border-paper-200 pt-4">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={pending}>
          Create project
        </Button>
      </div>
    </form>
  );
}

export function ProjectEditForm({
  project,
  onSubmit,
  onReload,
  pending,
  conflict,
  error,
}: {
  project: Project;
  onSubmit: (input: ProjectPatch) => void;
  onReload: () => void;
  pending: boolean;
  conflict: boolean;
  error: ApiError | null;
}) {
  const form = useForm<FormValues>({
    defaultValues: {
      title: project.title,
      description: project.description ?? '',
      researchArea: project.researchArea ?? '',
      startDate: project.startDate ?? '',
      targetDate: project.targetDate ?? '',
    },
  });

  useEffect(() => {
    form.reset({
      title: project.title,
      description: project.description ?? '',
      researchArea: project.researchArea ?? '',
      startDate: project.startDate ?? '',
      targetDate: project.targetDate ?? '',
    });
  }, [project, form]);

  const submit = form.handleSubmit((values) => {
    const candidate: ProjectPatch = {
      version: project.version,
      title: values.title,
      description: optional(values.description) ?? null,
      researchArea: optional(values.researchArea) ?? null,
      startDate: optional(values.startDate) ?? null,
      targetDate: optional(values.targetDate) ?? null,
    };
    const parsed = projectPatchSchema.safeParse(candidate);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (typeof field === 'string' && field in values) {
          form.setError(field as keyof FormValues, { message: issue.message });
        }
      }
      return;
    }
    onSubmit(parsed.data);
  });

  return (
    <form
      noValidate
      onSubmit={(event) => {
        void submit(event);
      }}
      className="space-y-5"
    >
      {conflict ? (
        <ConflictBanner
          onReload={onReload}
          unsavedText={JSON.stringify(form.getValues(), null, 2)}
        />
      ) : error ? (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-danger-600"
        >
          {error.message}
        </p>
      ) : null}
      <Fields register={form.register} errors={form.formState.errors} />
      <Button type="submit" loading={pending}>
        Save changes
      </Button>
    </form>
  );
}
