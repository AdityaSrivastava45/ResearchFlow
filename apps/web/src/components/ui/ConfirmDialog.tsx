import { useEffect, useRef } from 'react';
import { Button } from './Button.js';

/** PRD §7.1: destructive actions name the item being removed. */
export function ConfirmDialog({
  open,
  title,
  itemName,
  description,
  confirmLabel = 'Delete',
  pending = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  itemName: string;
  description?: string;
  confirmLabel?: string;
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !pending) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, pending, onCancel]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/50 p-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="rf-confirm-title"
        aria-describedby="rf-confirm-description"
        className="w-full max-w-md rounded-xl border border-paper-200 bg-white p-6 shadow-xl"
      >
        <h2 id="rf-confirm-title" className="text-lg font-semibold text-ink-900">
          {title}
        </h2>
        <p id="rf-confirm-description" className="mt-2 text-sm text-ink-700">
          Are you sure you want to {confirmLabel.toLowerCase()} <strong>{itemName}</strong>?{' '}
          {description ?? 'This action cannot be undone.'}
        </p>
        <div className="mt-6 flex justify-end gap-2">
          <Button ref={cancelRef} variant="secondary" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
          <Button variant="danger" onClick={onConfirm} loading={pending}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
