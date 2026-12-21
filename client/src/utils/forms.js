// Shows the API's field-level validation errors next to the matching form fields.
// API errors look like [{ field: 'email', message: '...' }].
// Returns true if at least one error matched a field in the form.
export function applyServerFieldErrors(apiError, setError, fieldNames) {
  let matched = false;
  for (const { field, message } of apiError.fieldErrors || []) {
    if (fieldNames.includes(field)) {
      setError(field, { type: 'server', message });
      matched = true;
    }
  }
  return matched;
}
