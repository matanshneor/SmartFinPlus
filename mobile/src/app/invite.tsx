/**
 * "איך מצרפים בן משפחה?" (Matan, 16.12): opens from the invite card on home.
 * One sentence, the code large with "העתקת הקוד" (the six characters only),
 * and small, "שליחה מהירה בוואטסאפ" with a short message and no link. Copied
 * or sent, the invite went out: the sheet closes and the card folds.
 *
 * A screen of its own, see-through, over home: so it also covers the bar at
 * the bottom. The code came with home's data (`screens.peek`).
 */
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

import { inviteSent } from '../home/inviteSent';
import { screens } from '../lib/cache';
import { tick } from '../lib/haptics';
import { HOME_TEXT, shortKey, whatsAppLink, type Home } from '../lib/home';
import { dismiss } from '../lib/prefs';
import { useTheme } from '../theme';
import { Sheet } from '../ui/overlays';
import { T } from '../ui/T';

const WHATSAPP_GREEN = '#1FA855';
const text = HOME_TEXT.invite;

export default function InviteScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [invite] = useState(() => screens.peek<Home>('/api/screens/home')?.invite ?? null);
  const [visible, setVisible] = useState(true);
  const [copied, setCopied] = useState(false);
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
  const copy = async () => {
    tick();
    await Clipboard.setStringAsync(invite.code).catch(() => undefined);
    setCopied(true);
    later.current = setTimeout(done, 900);
  };
  const whatsApp = () => {
    tick();
    Linking.openURL(whatsAppLink(invite.message ?? '')).catch(() => undefined);
    done();
  };

  return (
    <Sheet visible={visible} onClose={close} onGone={leave} title={text.sheetTitle}>
      <T style={{ fontSize: 16, lineHeight: 23, color: theme.textSoft }}>{text.sheetText}</T>
      <View style={{ alignItems: 'center', gap: 4, padding: 14, borderRadius: 16, backgroundColor: theme.goldDim, borderWidth: 1, borderStyle: 'dashed', borderColor: theme.goldBorder }}>
        <T style={{ fontSize: 13, color: theme.textMuted }}>{text.codeLabel}</T>
        <T weight="bold" ltr selectable accessibilityLabel={`${text.codeLabel}: ${invite.code.split('').join(' ')}`}
          style={{ fontSize: 28, letterSpacing: 6, color: theme.goldText }}>
          {invite.code}
        </T>
        <Pressable
          accessibilityRole="button" onPress={copy} disabled={copied}
          style={({ pressed }) => ({
            flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 36, marginTop: 6, marginBottom: 4, paddingHorizontal: 14,
            borderRadius: 18, borderWidth: 1, borderColor: theme.goldBorder, backgroundColor: theme.card, opacity: pressed ? 0.6 : 1,
          })}>
          {copied ? null : (
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={theme.goldText} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
              <Rect x="9" y="9" width="13" height="13" rx="2" />
              <Path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
            </Svg>
          )}
          <T weight="bold" style={{ fontSize: 14, color: theme.goldText }}>{copied ? text.copied : text.copy}</T>
        </Pressable>
        {invite.expiry ? <T style={{ fontSize: 13, color: theme.textMuted }}>{invite.expiry}</T> : null}
      </View>
      <Pressable
        accessibilityRole="link" onPress={whatsApp}
        style={({ pressed }) => ({ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, opacity: pressed ? 0.55 : 1 })}>
        <Svg width={17} height={17} viewBox="0 0 24 24" fill={WHATSAPP_GREEN}>
          <Path d="M17.47 14.38c-.3-.15-1.75-.86-2.02-.96-.27-.1-.47-.15-.67.15-.2.3-.77.96-.94 1.16-.17.2-.35.22-.64.07-.3-.15-1.25-.46-2.38-1.47-.88-.79-1.47-1.76-1.65-2.06-.17-.3-.02-.46.13-.6.13-.14.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.03-.52-.07-.15-.67-1.61-.92-2.2-.24-.58-.49-.5-.67-.5h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.07c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.22 1.36.19 1.87.12.57-.09 1.75-.72 2-1.41.25-.7.25-1.29.17-1.41-.07-.13-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 0 1-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.4 9.4 0 0 1-1.44-5.02c0-5.2 4.23-9.43 9.44-9.43a9.4 9.4 0 0 1 9.43 9.44c0 5.2-4.23 9.43-9.44 9.43zm8.03-17.46A11.3 11.3 0 0 0 12.05.7C5.8.7.7 5.79.7 12.04c0 2 .52 3.95 1.52 5.67L.6 23.3l5.73-1.5a11.3 11.3 0 0 0 5.71 1.46h.01c6.25 0 11.34-5.09 11.34-11.34 0-3.03-1.18-5.88-3.32-8.02z" />
        </Svg>
        <T weight="semibold" style={{ fontSize: 14, color: WHATSAPP_GREEN }}>{text.whatsapp}</T>
      </Pressable>
    </Sheet>
  );
}
