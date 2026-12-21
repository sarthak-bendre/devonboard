// Label + input + hint/error, wired for accessibility (aria-invalid, aria-describedby).
// Works with React Hook Form: <FormField label="Email" {...register('email')} error={errors.email} />
// (In React 19, `ref` is a normal prop, so register()'s ref reaches the <input>.)
import { useId } from 'react';

export default function FormField({
  label,
  error,
  hint,
  as = 'input',
  className = '',
  ...inputProps
}) {
  const id = useId();
  const messageId = `${id}-message`;
  const Control = as; // 'input' or 'textarea'
  const message = error?.message || hint;

  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={error ? 'true' : 'false'}
        aria-describedby={message ? messageId : undefined}
        className={`block w-full rounded-lg border bg-white px-3 py-2 text-sm shadow-xs placeholder:text-slate-400 focus:outline-2 focus:outline-offset-0 ${
          error
            ? 'border-rose-400 focus:outline-rose-500'
            : 'border-slate-300 focus:outline-indigo-500'
        }`}
        {...inputProps}
      />
      {message && (
        <p
          id={messageId}
          className={`mt-1.5 text-sm ${error ? 'text-rose-600' : 'text-slate-500'}`}
        >
          {message}
        </p>
      )}
    </div>
  );
}
