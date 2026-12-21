// Copies text to the clipboard and briefly confirms it ("Copied!").
import { useEffect, useState } from 'react';
import Button from './Button';

export default function CopyButton({ text, label = 'Copy', ...props }) {
  const [state, setState] = useState('idle'); // idle | copied | failed

  useEffect(() => {
    if (state === 'idle') return;
    const timer = setTimeout(() => setState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [state]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState('copied');
    } catch {
      setState('failed'); // e.g. clipboard blocked by the browser
    }
  };

  return (
    <Button variant="secondary" size="sm" onClick={copy} {...props}>
      <span aria-live="polite">
        {state === 'copied' ? 'Copied!' : state === 'failed' ? 'Copy failed' : label}
      </span>
    </Button>
  );
}
