// Lead action: mark a developer's blocked step as resolved (it becomes available again).
import { useState } from 'react';
import { assignmentsApi } from '../../api/assignments.api';
import Button from '../Button';

export default function UnblockButton({ assignmentId, stepId, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const unblock = async () => {
    setBusy(true);
    setError(null);
    try {
      await assignmentsApi.unblock(assignmentId, stepId);
      onDone();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="text-right">
      <Button variant="secondary" size="sm" loading={busy} onClick={unblock}>
        Mark resolved
      </Button>
      {error && (
        <p role="alert" className="mt-1 text-xs text-rose-600">
          {error}
        </p>
      )}
    </div>
  );
}
