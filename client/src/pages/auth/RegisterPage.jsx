// Registration. The role is NOT chosen here: with an invite code you join that project
// as a developer; without one you become a team lead. The server decides.
//
// A lead can share a link like /register?invite=K7QM-2XPA to pre-fill the code.
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../hooks/useAuth';
import AuthLayout from '../../layouts/AuthLayout';
import FormField from '../../components/FormField';
import Button from '../../components/Button';
import Alert from '../../components/Alert';
import { applyServerFieldErrors } from '../../utils/forms';

const FIELDS = ['name', 'email', 'password', 'inviteCode'];
const passwordBytes = (value) => new TextEncoder().encode(value).length;

const schema = z
  .object({
    name: z.string().trim().min(2, { error: 'Name must be at least 2 characters' }).max(60),
    email: z.email({ error: 'Enter a valid email address' }),
    password: z
      .string()
      .min(8, { error: 'Use at least 8 characters' })
      .refine((value) => passwordBytes(value) <= 72, { error: 'Password is too long' }),
    confirmPassword: z.string(),
    inviteCode: z
      .string()
      .trim()
      .toUpperCase()
      .refine((value) => value === '' || /^[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(value), {
        error: 'Invite codes look like K7QM-2XPA',
      }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    error: 'Passwords do not match',
  });

export default function RegisterPage() {
  const { register: registerAccount } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { inviteCode: searchParams.get('invite') || '' },
  });

  // Re-renders only when the invite code changes, to update the title and button text.
  const inviteValue = useWatch({ control, name: 'inviteCode' });
  const hasInvite = inviteValue?.trim().length > 0;

  // confirmPassword is only checked in the browser; it is not sent to the API.
  const onSubmit = async ({ name, email, password, inviteCode }) => {
    setServerError(null);
    try {
      await registerAccount({ name, email, password, ...(inviteCode ? { inviteCode } : {}) });
      navigate('/', { replace: true });
    } catch (err) {
      // Field problems go next to the field; anything else at the top.
      if (!applyServerFieldErrors(err, setError, FIELDS)) setServerError(err.message);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle={
        hasInvite
          ? 'You will join your team’s project as a developer.'
          : 'Without an invite code you will start as a team lead.'
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {serverError && <Alert tone="error">{serverError}</Alert>}

        <FormField
          label="Full name"
          autoComplete="name"
          {...register('name')}
          error={errors.name}
        />
        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          {...register('email')}
          error={errors.email}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          hint="At least 8 characters."
          {...register('password')}
          error={errors.password}
        />
        <FormField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          {...register('confirmPassword')}
          error={errors.confirmPassword}
        />
        <FormField
          label="Invite code (optional)"
          placeholder="K7QM-2XPA"
          autoComplete="off"
          hint="Got a code from your team lead? Enter it to join their project."
          {...register('inviteCode')}
          error={errors.inviteCode}
        />

        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          {hasInvite ? 'Join as developer' : 'Create lead account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-indigo-600 hover:text-indigo-500">
          Log in
        </Link>
      </p>
    </AuthLayout>
  );
}
