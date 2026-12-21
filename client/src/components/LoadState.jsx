// Loading / error handling for data from useAsync, so every page shows the same states.
// Renders children(data) only when the data is ready.
import { PageSpinner } from './Spinner';
import Alert from './Alert';
import Button from './Button';

export default function LoadState({ loading, error, reload, label = 'Loading…', data, children }) {
  if (loading && !data) return <PageSpinner label={label} />;
  if (error) {
    return (
      <Alert
        tone="error"
        title="Something went wrong"
        action={
          reload && (
            <Button variant="secondary" size="sm" onClick={reload}>
              Retry
            </Button>
          )
        }
      >
        {error.message}
      </Alert>
    );
  }
  return children(data);
}
