/**
 * The comparison between months (the site's `months_view.html` and
 * `months.js`), reorganised on 15.12: one range at the top for every chart,
 * which stays there while the screen scrolls; income, expenses and savings
 * month by month; what was left of each month; the expenses of one category;
 * each family member's expenses or income; each chart with its average,
 * highest and lowest under it. Then the card of the year's summary, and a
 * table of every month the family has, year by year.
 *
 * The server sends twelve months (`/api/screens/months`); which of them a
 * chart shows, and a category's numbers within them, are `lib/compare.ts`.
 */
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { Pressable, RefreshControl, ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  categoryGroups, categoryInRange, categoryLine, categoryStats, COMPARE_PATH, COMPARE_TEXT, DEFAULT_RANGE, leftGroups, leftStats,
  memberGroups, memberKinds, memberStats, openingCategory, RANGES, rangesShown, totalsGroups, totalsStats,
  type ArchiveMonth, type Compare, type MemberSeries, type Piece, type Range, type Stat,
} from '../../lib/compare';
import { tick } from '../../lib/haptics';
import { useScreen } from '../../lib/useScreen';
import { Section } from '../../month/parts';
import { YearCard } from '../../recap/entry';
import { BAR_COLORS, useTheme, type Theme } from '../../theme';
import { useTx } from '../../tx/TxProvider';
import { Bars, BarsLegend } from '../../ui/Bars';
import { useGo } from '../../ui/go';
import { Button, card, Chevron, Chip, ErrorState, OfflineNote, ScreenSkeleton, useDockSpace, useTabTop, PULL_TINT, PullSpinner } from '../../ui/kit';
import { T } from '../../ui/T';
import { Top, TOP_SHORT } from '../../ui/Top';

export default function CompareScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const dock = useDockSpace();
  const router = useRouter();
  const go = useGo();
  const tx = useTx();
  const { state, refreshing, refresh, retry, offline } = useScreen<Compare>(COMPARE_PATH);

  const [range, setRange] = useState<Range>(DEFAULT_RANGE);
  /** The category that was chosen, by a touch or by the address that led here. */
  const [chosen, setChosen] = useState<string | undefined>(undefined);
  /** What the family members' chart shows: their expenses or their income. */
  const [memberKind, setMemberKind] = useState<'expense' | 'income'>('expense');
  /** The range's place under the title, and whether the screen has scrolled past it (then it stays at the top). */
  const rangeTop = useRef<number | null>(null);
  const [stuck, setStuck] = useState(false);

  // Arriving from a category on the month screen ("השוואה לחודשים קודמים"):
  // its chart opens on that category, and the screen stops at it
  const asked = useLocalSearchParams<{ cat?: string; at?: string }>();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useTabTop('months', scroll);
  // Where the cards begin under the title, and where the category's card is among them
  const cardsTop = useRef(0);
  const categoryTop = useRef<number | null>(null);
  // The row of categories, and where each of them is in it
  const chips = useRef<ComponentRef<typeof ScrollView>>(null);
  const chipPlaces = useRef<Record<string, { x: number; width: number }>>({});
  const chipsWidth = useRef(0);
  const [arrived, setArrived] = useState(0);
  useEffect(() => {
    if (!asked.at || !asked.cat) return;
    setChosen(asked.cat);
    setArrived((n) => n + 1);
    // `at` changes on every arrival; the category comes with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [asked.at]);
  const ready = state.kind === 'ready';
  useEffect(() => {
    if (!arrived || !ready) return;
    // Once the cards have their places
    const timer = setTimeout(() => {
      if (categoryTop.current === null) return;
      scroll.current?.scrollTo({ y: Math.max(0, cardsTop.current + categoryTop.current - insets.top - 12), animated: true });
      // The category that was asked for may be far along the row: it comes to the middle
      const chip = asked.cat ? chipPlaces.current[asked.cat] : undefined;
      if (chip) chips.current?.scrollTo({ x: Math.max(0, chip.x + chip.width / 2 - chipsWidth.current / 2), animated: false });
    }, 120);
    return () => clearTimeout(timer);
    // `asked.cat` is read as it is when the arrival is counted
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [arrived, ready, insets.top]);

  const view = ready ? state.data : null;
  const months = view?.cat_trend?.months ?? [];
  const categories = view?.cat_trend?.categories ?? [];
  const current = openingCategory(categories, chosen);
  const category = useMemo(() => {
    const found = categories.find((c) => c.key === current);
    return found ? categoryInRange(found, months, range) : null;
    // The answer's own lists are what this follows
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, current, range]);

  if (state.kind === 'loading') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg }}>
        <StatusBar style="auto" />
        <Top theme={theme} style={{ height: insets.top + TOP_SHORT }}>{null}</Top>
        <View style={{ marginTop: -40 }}>
          <ScreenSkeleton theme={theme} />
        </View>
      </View>
    );
  }
  if (state.kind === 'error') {
    return (
      <View style={{ flex: 1, backgroundColor: theme.bg, justifyContent: 'center', paddingBottom: dock }}>
        <StatusBar style="auto" />
        <ErrorState theme={theme} message={state.message} onRetry={retry} />
      </View>
    );
  }

  const data = state.data;
  const toMonth = (group: { year: number; month: number }) => {
    tick();
    go(`/month?year=${group.year}&month=${group.month}`);
  };
  const totals = totalsGroups(data.trend, range);
  const left = leftGroups(data.trend, range);
  const kinds = months.length ? memberKinds(data) : [];
  const kind = kinds.find((k) => k.kind === memberKind) ?? kinds[0];
  const ranges = !data.empty && rangesShown(data);
  const pickRange = (key: Range) => { tick(); setRange(key); };

  return (
    <View style={{ flex: 1, backgroundColor: theme.bg }}>
      <StatusBar style="auto" />
      <ScrollView
        ref={scroll} contentContainerStyle={{ paddingBottom: dock }}
        scrollEventThrottle={32}
        onScroll={ranges ? (e) => {
          const now = rangeTop.current !== null && e.nativeEvent.contentOffset.y > rangeTop.current - insets.top - 8;
          if (now !== stuck) setStuck(now);
        } : undefined}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={PULL_TINT} />}>
        <Top theme={theme} style={{ minHeight: insets.top + TOP_SHORT, paddingTop: insets.top + 14, paddingHorizontal: 20 }}>
          <T weight="medium" accessibilityRole="header" style={{ color: theme.heroText, fontSize: 21 }}>{COMPARE_TEXT.title}</T>
          <T style={{ color: theme.heroTextMuted, fontSize: 13, marginTop: 9, marginBottom: 29 }}>{COMPARE_TEXT.subtitle}</T>
        </Top>

        {/* The range of every chart on the screen (Matan, 15.12): at the top, and
            it stays there while the screen scrolls (the copy below the list) */}
        {ranges ? (
          <View
            onLayout={(e) => { rangeTop.current = e.nativeEvent.layout.y; }}
            style={{ marginHorizontal: 16, marginTop: -40, opacity: stuck ? 0 : 1 }}>
            <RangeBar theme={theme} range={range} onPick={pickRange} />
          </View>
        ) : null}

        <View
          onLayout={(e) => { cardsTop.current = e.nativeEvent.layout.y; }}
          style={{ paddingHorizontal: 16, marginTop: ranges ? 14 : -40, gap: 14 }}>
          {offline ? (
            <View style={{ marginHorizontal: -16, marginTop: ranges ? 0 : 40 }}>
              <OfflineNote theme={theme} />
            </View>
          ) : null}

          {data.empty ? (
            <View style={[card(theme), { alignItems: 'center', gap: 8, paddingVertical: 28 }]}>
              <T weight="semibold" center style={{ fontSize: 18 }}>{COMPARE_TEXT.empty}</T>
              <T center style={{ color: theme.textMuted, fontSize: 14, marginBottom: 10 }}>{COMPARE_TEXT.emptySub}</T>
              <Button theme={theme} label={COMPARE_TEXT.first} onPress={() => { tick(); tx.openAdd({ type: 'expense' }); }} />
            </View>
          ) : (
            <>
              <Section theme={theme} title={COMPARE_TEXT.totals}>
                <Bars
                  theme={theme} scale height={240} label={COMPARE_TEXT.totalsChart} groups={totals}
                  colors={[BAR_COLORS.income, BAR_COLORS.expense, BAR_COLORS.savings]}
                  onPress={(i) => toMonth(totals[i])}
                />
                <BarsLegend
                  theme={theme}
                  items={[
                    { color: BAR_COLORS.income, name: COMPARE_TEXT.income },
                    { color: BAR_COLORS.expense, name: COMPARE_TEXT.expense },
                    { color: BAR_COLORS.savings, name: COMPARE_TEXT.savings },
                  ]}
                />
                <StatsRow theme={theme} stats={totalsStats(data.trend, range)} />
              </Section>

              <Section theme={theme} title={COMPARE_TEXT.left}>
                <Bars
                  theme={theme} over height={200} label={COMPARE_TEXT.leftChart} groups={left.groups}
                  colors={[BAR_COLORS.income]} below={BAR_COLORS.expense} lighter={left.lighter}
                  onPress={(i) => toMonth(left.groups[i])}
                />
                <StatsRow theme={theme} stats={leftStats(data.trend, range)} />
              </Section>

              {category ? (
                <Section
                  theme={theme} title={COMPARE_TEXT.byCategory}
                  onLayout={(e) => { categoryTop.current = e.nativeEvent.layout.y; }}>
                  {/* The row scrolls sideways when the categories are many */}
                  <ScrollView
                    ref={chips} horizontal showsHorizontalScrollIndicator={false} accessibilityLabel={COMPARE_TEXT.chooseCategory}
                    onLayout={(e) => { chipsWidth.current = e.nativeEvent.layout.width; }}
                    style={{ marginHorizontal: -16, marginBottom: 12 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
                    {categories.map((c) => (
                      <View key={c.key} onLayout={(e) => { chipPlaces.current[c.key] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width }; }}>
                        <Chip
                          theme={theme} small label={`${c.icon || ''} ${c.name}`.trim()} on={c.key === current}
                          onPress={() => { tick(); setChosen(c.key); }}
                        />
                      </View>
                    ))}
                  </ScrollView>
                  <Sentence theme={theme} pieces={categoryLine(category)} />
                  <CategoryChart
                    theme={theme} category={category}
                    onMonth={(year, month) => {
                      tick();
                      router.push({ pathname: '/category-month', params: { cat: category.key, year: String(year), month: String(month) } });
                    }}
                  />
                  <StatsRow theme={theme} stats={categoryStats(category)} live />
                </Section>
              ) : null}

              {kind ? (
                <Section theme={theme} title={COMPARE_TEXT.byMember}>
                  {kinds.length > 1 ? (
                    <Segmented
                      theme={theme} label={COMPARE_TEXT.memberKinds} value={kind.kind}
                      items={kinds.map((k) => ({ key: k.kind, label: k.label }))}
                      onPick={(key) => { tick(); setMemberKind(key); }}
                      style={{ marginBottom: 12 }}
                    />
                  ) : null}
                  <MemberChart
                    theme={theme} members={kind.series} months={months} range={range} onMonth={toMonth}
                    label={kind.kind === 'income' ? COMPARE_TEXT.memberIncomeChart : COMPARE_TEXT.memberChart}
                  />
                  <BarsLegend theme={theme} items={kind.series.map((member) => ({ color: member.color, name: member.name }))} />
                  <StatsRow theme={theme} stats={memberStats(kind.series, months, range)} live />
                </Section>
              ) : null}

              {/* The year in one summary: "2026 עד עכשיו" during it, "סיכום 2026" once it is over.
                  Above the month tables (Matan, 7.12): under them it was never reached */}
              <YearCard
                theme={theme} title={data.recap.title} sub={data.recap.sub}
                onPress={() => { tick(); router.push({ pathname: '/recap', params: { year: String(data.recap.year) } }); }}
              />

              {/* Every month the family has, year by year: an archive the range does not touch */}
              {data.years.map((year) => (
                <YearBlock key={year.year} theme={theme} year={year.year} open={year.open} months={year.months} onMonth={(href) => { tick(); go(href); }} />
              ))}
            </>
          )}
        </View>
      </ScrollView>
      {ranges && stuck ? (
        <>
          {/* The screen's colour behind it, to its middle: the cards pass under it, not around it */}
          <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, height: insets.top + 30, backgroundColor: theme.bg }} />
          <View style={{ position: 'absolute', top: insets.top + 6, left: 16, right: 16 }}>
            <RangeBar theme={theme} range={range} onPick={pickRange} />
          </View>
        </>
      ) : null}
      <PullSpinner refreshing={refreshing} />
    </View>
  );
}

/** A sentence over a chart: its strong parts bold, a difference in the colour of more or less. */
function Sentence({ theme, pieces }: { theme: Theme; pieces: Piece[] | null }) {
  if (!pieces) return null;
  return (
    <T accessibilityLiveRegion="polite" style={{ color: theme.textSoft, fontSize: 14, lineHeight: 21, marginBottom: 10 }}>
      {pieces.map((piece, i) => (
        <T
          key={i} weight={piece.strong ? 'bold' : 'regular'}
          style={{
            fontSize: 14,
            color: piece.tone === 'deficit' ? theme.expense : piece.tone === 'surplus' ? theme.income
              : piece.strong ? theme.text : theme.textSoft,
          }}>
          {piece.text}
        </T>
      ))}
    </T>
  );
}

/** The range of the screen's charts: three choices side by side, on a card. */
function RangeBar({ theme, range, onPick }: { theme: Theme; range: Range; onPick: (key: Range) => void }) {
  return (
    <Segmented
      theme={theme} raised label={COMPARE_TEXT.ranges} value={range}
      items={RANGES.map(([key, label]) => ({ key, label }))} onPick={onPick}
    />
  );
}

/**
 * Choices side by side, one of them chosen. `raised`: a card of its own with
 * the chosen one in gold (the range at the top); otherwise sunk into its card.
 */
function Segmented<K extends string | number>({
  theme, items, value, onPick, label, raised = false, style,
}: {
  theme: Theme; items: { key: K; label: string }[]; value: K; onPick: (key: K) => void; label: string;
  raised?: boolean; style?: ViewStyle;
}) {
  return (
    <View
      accessibilityRole="tablist" accessibilityLabel={label}
      style={[
        { flexDirection: 'row', gap: 4, padding: raised ? 5 : 3, borderRadius: raised ? 18 : 12 },
        raised
          ? { backgroundColor: theme.card, borderWidth: 1, borderColor: theme.border,
              shadowColor: '#785F1E', shadowOpacity: 0.10, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 3 }
          : { backgroundColor: theme.field },
        style,
      ]}>
      {items.map((item) => {
        const on = item.key === value;
        return (
          <Pressable
            key={String(item.key)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            onPress={() => { if (!on) onPick(item.key); }}
            style={({ pressed }) => ({
              flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: raised ? 38 : 34,
              borderRadius: raised ? 13 : 9, opacity: pressed ? 0.7 : 1,
              backgroundColor: on ? (raised ? theme.button : theme.card) : 'transparent',
            })}>
            <T weight={on ? 'semibold' : 'medium'} style={{ fontSize: 14, color: on ? (raised ? theme.buttonText : theme.text) : theme.textSoft }}>
              {item.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** The numbers under a chart, side by side: what each is, the amount, and the month or "לחודש" under it. */
function StatsRow({ theme, stats, live = false }: { theme: Theme; stats: Stat[]; live?: boolean }) {
  return (
    <View
      accessibilityLiveRegion={live ? 'polite' : 'none'}
      style={{ flexDirection: 'row', marginTop: 12, paddingTop: 10, borderTopWidth: 1, borderTopColor: theme.divider }}>
      {stats.map((stat, i) => (
        <View
          key={`${stat.label}-${i}`} accessible
          accessibilityLabel={`${stat.label}: ${stat.value}${stat.sub ? `, ${stat.sub}` : ''}`}
          style={{ flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: 4, borderRightWidth: i ? 1 : 0, borderRightColor: theme.divider }}>
          <T center numberOfLines={1} style={{ color: theme.textMuted, fontSize: 12 }}>{stat.label}</T>
          <T
            weight="bold" ltr center numberOfLines={1}
            style={{
              fontSize: 16, fontVariant: ['tabular-nums'],
              color: stat.color ?? (stat.tone === 'expense' ? theme.expense : stat.tone === 'income' ? theme.income : theme.text),
            }}>
            {stat.value}
          </T>
          {stat.sub ? <T center numberOfLines={1} style={{ color: theme.textMuted, fontSize: 11 }}>{stat.sub}</T> : null}
        </View>
      ))}
    </View>
  );
}

function CategoryChart({
  theme, category, onMonth,
}: { theme: Theme; category: NonNullable<ReturnType<typeof categoryInRange>>; onMonth: (year: number, month: number) => void }) {
  const { groups, lighter } = categoryGroups(category);
  return (
    <Bars
      theme={theme} over height={200} label={COMPARE_TEXT.categoryChart} groups={groups} colors={[BAR_COLORS.expense]}
      average={category.avg} lighter={lighter}
      onPress={(i) => onMonth(groups[i].year, groups[i].month)}
    />
  );
}

function MemberChart({
  theme, members, months, range, onMonth, label,
}: {
  theme: Theme; members: MemberSeries[]; months: NonNullable<Compare['cat_trend']>['months']; range: Range;
  onMonth: (group: { year: number; month: number }) => void; label: string;
}) {
  const groups = memberGroups(members, months, range);
  return (
    <Bars
      theme={theme} scale height={230} label={label} groups={groups}
      colors={members.map((member) => member.color)} onPress={(i) => onMonth(groups[i])}
    />
  );
}

/** A year's months as a table: closed for an earlier year, and a touch on its title opens it. */
function YearBlock({
  theme, year, open: startsOpen, months, onMonth,
}: { theme: Theme; year: number; open: boolean; months: ArchiveMonth[]; onMonth: (href: string) => void }) {
  const [open, setOpen] = useState(startsOpen);
  const number = { fontSize: 13, fontVariant: ['tabular-nums' as const] };
  // A number stands at the left of its column, and the column's title over it.
  // Placed by the layout, which is right-to-left on every phone, and not by
  // the text's alignment: see `T`
  const cell = { flex: 1, alignItems: 'flex-end' as const };
  // The balance's column at a set width. Not `flex: 0` with a width: the web
  // reads that as no width at all, and the balance sat on top of the savings
  const last = { alignItems: 'flex-end' as const, flexGrow: 0, flexShrink: 0, flexBasis: '24%' as const };
  return (
    <View style={[card(theme), { padding: 0, overflow: 'hidden' }]}>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={String(year)}
        onPress={() => { tick(); setOpen(!open); }}
        style={{
          flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52,
          paddingVertical: 14, paddingHorizontal: 16,
          borderBottomWidth: open ? 1 : 0, borderBottomColor: theme.divider,
        }}>
        <T weight="bold" ltr style={{ color: theme.goldText, fontSize: 18, letterSpacing: 0.7 }}>{year}</T>
        <Chevron color={theme.goldText} open={open} size={18} />
      </Pressable>
      {open ? (
        <View style={{ paddingHorizontal: 12, paddingBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 9, paddingHorizontal: 2 }}>
            <T weight="medium" style={{ width: '23%', color: theme.textMuted, fontSize: 12 }}>{COMPARE_TEXT.month}</T>
            {[COMPARE_TEXT.income, COMPARE_TEXT.expense, COMPARE_TEXT.savings].map((name) => (
              <View key={name} style={cell}>
                <T weight="medium" style={{ color: theme.textMuted, fontSize: 12 }}>{name}</T>
              </View>
            ))}
            <View style={last}>
              <T weight="medium" style={{ color: theme.textMuted, fontSize: 12 }}>{COMPARE_TEXT.balance}</T>
            </View>
          </View>
          {months.map((m) => (
            <Pressable
              key={m.month} accessibilityRole="button"
              accessibilityLabel={`${m.name}${m.current ? `, ${COMPARE_TEXT.thisMonth}` : ''}: ${COMPARE_TEXT.income} ₪${m.income}, ${COMPARE_TEXT.expense} ₪${m.expense}, ${COMPARE_TEXT.savings} ₪${m.savings}, ${COMPARE_TEXT.balance} ₪${m.balance}`}
              onPress={() => onMonth(m.href)}
              style={({ pressed }) => ({
                flexDirection: 'row', alignItems: 'center', minHeight: 46, paddingVertical: 10, paddingHorizontal: 2,
                borderTopWidth: 1, borderTopColor: theme.divider, backgroundColor: pressed ? theme.field : 'transparent',
              })}>
              <View style={{ width: '23%' }}>
                <T weight="bold" numberOfLines={1} style={{ fontSize: 15 }}>{m.name}</T>
                {m.current ? <T weight="semibold" style={{ color: theme.goldText, fontSize: 12 }}>{COMPARE_TEXT.thisMonth}</T> : null}
              </View>
              <View style={cell}><T weight="semibold" ltr numberOfLines={1} style={[number, { color: theme.income }]}>{m.income}</T></View>
              <View style={cell}><T weight="semibold" ltr numberOfLines={1} style={[number, { color: theme.expense }]}>{m.expense}</T></View>
              <View style={cell}><T weight="semibold" ltr numberOfLines={1} style={[number, { color: theme.goldText }]}>{m.savings}</T></View>
              <View style={last}>
                <T weight="bold" ltr numberOfLines={1} style={[number, { color: m.deficit ? theme.expense : theme.income }]}>{m.balance}</T>
              </View>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}
