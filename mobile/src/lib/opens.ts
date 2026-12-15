/**
 * "The app was opened" (Matan, 15.12.2026), as the site has done since 10.11.
 *
 * The site's `core.js` posts `/api/app-open` when a page loads and whenever it
 * comes back to the screen; the app did not, so a family that only uses the
 * app showed transactions but no opens in the activity report. This is the
 * same thing for the app: once when it starts signed in, and again whenever it
 * comes back to the front.
 *
 * Fire and forget, like the site: nothing waits for it, and a failure is a
 * line in the log, never something on the screen. The phone skips a repeat
 * within 5 minutes (the database skips one too), so switching to WhatsApp and
 * back doesn't send a request each time. Kept in memory only: a restart of
 * the app may send one more, which the database throws away.
 */

export const OPEN_QUIET_MS = 5 * 60 * 1000;

export type OpenReporter = {
  /** Reports an open, unless one was sent in the last 5 minutes. */
  report(): void;
  /** Forgets the last report: the next one goes out (sign-out, another person). */
  reset(): void;
};

export function createOpenReporter(
  send: () => Promise<unknown>,
  now: () => number = Date.now,
  log: (message: string) => void = (message) => console.warn(message),
): OpenReporter {
  let last: number | null = null;
  return {
    report() {
      const at = now();
      if (last !== null && at >= last && at - last < OPEN_QUIET_MS) return;
      last = at;
      try {
        send().catch((e: unknown) => log(`app-open: ${e instanceof Error ? e.message : String(e)}`));
      } catch (e) {
        log(`app-open: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
    reset() {
      last = null;
    },
  };
}
