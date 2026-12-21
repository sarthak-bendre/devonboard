// Create / edit form for a project. The tech stack is typed as "React, Node.js" and sent
// to the API as an array.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import FormField from '../FormField';
import Button from '../Button';
import Alert from '../Alert';
import { applyServerFieldErrors } from '../../utils/forms';

const FIELDS = ['name', 'description', 'techStack', 'repoUrl'];

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { error: 'Name must be at least 2 characters' })
    .max(100, { error: 'Name must be 100 characters or fewer' }),
  description: z.string().trim().max(2000, { error: 'Keep the description under 2000 characters' }),
  techStack: z.string(),
  repoUrl: z
    .string()
    .trim()
    .refine((value) => value === '' || /^https?:\/\/\S+$/i.test(value), {
      error: 'Use a full URL starting with http:// or https://',
    }),
});

const toFormValues = (project) => ({
  name: project?.name ?? '',
  description: project?.description ?? '',
  techStack: project?.techStack?.join(', ') ?? '',
  repoUrl: project?.repoUrl ?? '',
});

const toPayload = (values) => ({
  ...values,
  techStack: values.techStack
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 20),
});

export default function ProjectForm({ project, onSubmit, submitLabel, onCancel }) {
  const [serverError, setServerError] = useState(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({ resolver: zodResolver(schema), defaultValues: toFormValues(project) });

  const submit = async (values) => {
    setServerError(null);
    try {
      await onSubmit(toPayload(values));
    } catch (err) {
      if (!applyServerFieldErrors(err, setError, FIELDS)) setServerError(err.message);
    }
  };

  return (
    <form onSubmit={handleSubmit(submit)} noValidate className="space-y-4">
      {serverError && <Alert tone="error">{serverError}</Alert>}
      <FormField label="Project name" {...register('name')} error={errors.name} />
      <FormField
        label="Description"
        as="textarea"
        rows={3}
        {...register('description')}
        error={errors.description}
      />
      <FormField
        label="Tech stack"
        placeholder="React, Node.js, MongoDB"
        hint="Separate items with commas."
        {...register('techStack')}
        error={errors.techStack}
      />
      <FormField
        label="Repository URL"
        type="url"
        placeholder="https://github.com/your-team/your-repo"
        {...register('repoUrl')}
        error={errors.repoUrl}
      />
      <div className="flex justify-end gap-3 pt-2">
        {onCancel && (
          <Button variant="secondary" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        )}
        <Button type="submit" loading={isSubmitting} disabled={project && !isDirty}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
