/**
 * The message to show for a failure. Errors from native code arrive wrapped
 * ("Call to function 'X' has been rejected. → Caused by: …"); only the cause
 * means anything to the person reading it.
 */
export function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String((error as { message?: unknown })?.message ?? error);
  const cause = message.split(/→\s*Caused by:\s*/).pop() ?? message;
  return cause.trim() || 'Something went wrong.';
}
