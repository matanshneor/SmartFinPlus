/**
 * The invite sheet (`app/invite.tsx`) tells home that the invite went out
 * (copied or sent): home folds its card to the line, even when the card was
 * open again from that line.
 */
const listeners = new Set<() => void>();

export function inviteSent(): void {
  listeners.forEach((listener) => listener());
}

export function onInviteSent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
