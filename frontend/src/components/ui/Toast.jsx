import { useEffect } from 'react';

export default function Toast({ message, type = 'success', onDismiss, duration = 4000 }) {
  useEffect(() => {
    const t = setTimeout(onDismiss, duration);
    return () => clearTimeout(t);
  }, [onDismiss, duration]);

  const bg = type === 'error' ? 'bg-[var(--color-danger)]' : 'bg-[var(--color-success)]';

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 px-4 py-3 rounded-lg shadow-lg text-white text-sm font-medium ${bg} transition-opacity duration-200`}
      role="alert"
    >
      {message}
    </div>
  );
}
