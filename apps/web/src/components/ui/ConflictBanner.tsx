import { Button } from './Button.js';

/** FR-076: on 409 VERSION_CONFLICT, preserve unsaved input and offer reload or copy. */
export function ConflictBanner({
  onReload,
  unsavedText,
}: {
  onReload: () => void;
  unsavedText?: string | undefined;
}) {
  const keepMyText = () => {
    if (unsavedText && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(unsavedText);
    }
  };

  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-200 bg-amber-100/70 px-4 py-3 text-sm text-amber-600"
    >
      <p className="font-semibold">This record was updated elsewhere.</p>
      <p className="mt-0.5">Your unsaved input is still here. Choose how to continue.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" onClick={onReload}>
          Reload latest
        </Button>
        {unsavedText !== undefined && (
          <Button size="sm" variant="ghost" onClick={keepMyText}>
            Keep my text to copy
          </Button>
        )}
      </div>
    </div>
  );
}
