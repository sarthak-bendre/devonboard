import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../hooks/useAuth';
import AuthLayout from '../../layouts/AuthLayout';
import FormField from '../../components/FormField';
import Button from '../../components/Button';
import Alert from '../../components/Alert';

// Same rules as the API's loginSchema, so most mistakes are caught before a request.
const schema = z.object({
  email: z.email({ error: 'Enter a valid email address' }),
  password: z.string().min(1, { error: 'Enter your password' }),
});

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  const onSubmit = async (values) => {
    setServerError(null);
    try {
      await login(values);
      // Back to the page they originally asked for, or their home.
      navigate(location.state?.from || '/', { replace: true });
    } catch (err) {
      setServerError(err.message);
    }
  };

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Pick up where you left off.">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {location.state?.message && !serverError && (
          <Alert tone="warning">{location.state.message}</Alert>
        )}
        {serverError && <Alert tone="error">{serverError}</Alert>}

        <FormField
          label="Email"
          type="email"
          autoComplete="email"
          autoFocus
          {...register('email')}
          error={errors.email}
        />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          {...register('password')}
          error={errors.password}
        />

        <Button type="submit" size="lg" loading={isSubmitting} className="w-full">
          Log in
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        New here?{' '}
        <Link to="/register" className="font-medium text-indigo-600 hover:text-indigo-500">
          Create an account
        </Link>
      </p>

      {import.meta.env.DEV && (
        <p className="mt-8 rounded-lg bg-slate-100 p-3 text-xs text-slate-500">
          Demo data (after <code>npm run seed</code>): lead@demo.devonboard.dev or
          neha@demo.devonboard.dev, password <code>Password123!</code>
        </p>
      )}
    </AuthLayout>
  );
}
