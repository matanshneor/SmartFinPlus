/**
 * "איך מצרפים בן משפחה?" (Matan, 16.12): opens from the invite card on home.
 * One sentence and the code to pass on (`home/InviteCode`). Copied or sent,
 * the invite went out: the sheet closes and the card folds.
 *
 * A screen of its own, see-through, over home: so it also covers the bar at
 * the bottom. The code came with home's data (`screens.peek`).
 */
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';

import { InviteCode } from '../home/InviteCode';
import { inviteSent } from '../home/inviteSent';
import { screens } from '../lib/cache';
import { HOME_TEXT, shortKey, type Home } from '../lib/home';
import { ONBOARDING_TEXT as O } from '../lib/onboarding';
import { dismiss } from '../lib/prefs';
import { useTheme } from '../theme';
import { Sheet } from '../ui/overlays';
import { T } from '../ui/T';

const text = HOME_TEXT.invite;

export default function InviteScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [invite] = useState(() => screens.peek<Home>('/api/screens/home')?.invite ?? null);
  const [visible, setVisible] = useState(true);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));
  // Opened with no home behind it: no code to show
  useEffect(() => {
    if (!invite) leave();
    return () => {
      if (later.current) clearTimeout(later.current);
    };
    // Once, on arrival
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (!invite) return null;

  const close = () => setVisible(false);
  // The invite went out: the card on home folds to its line
  const done = () => {
    dismiss(shortKey(invite.key));
    inviteSent();
    close();
  };

  return (
    <Sheet visible={visible} onClose={close} onGone={leave} title={text.sheetTitle}>
      {/* The signup step's own sentence (Matan, 16.12): the join choice by its name */}
      <T style={{ fontSize: 16, lineHeight: 23, color: theme.textSoft }}>
        {O.readyBefore}
        <T weight="bold" style={{ color: theme.text }}>{`"${O.joinTitle}"`}</T>
        {O.readyAfter}
      </T>
      <InviteCode
        theme={theme} code={invite.code} expiry={invite.expiry} message={invite.message}
        // "✓ הקוד הועתק" a moment, then closed
        onCopied={() => { later.current = setTimeout(done, 900); }}
        onSent={done}
      />
    </Sheet>
  );
}
