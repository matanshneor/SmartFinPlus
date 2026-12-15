/**
 * The comparison screen, as plain code (the site's `months.js`): which months
 * a chart shows in the chosen range, what a category's numbers are in that
 * range, the sentences, and the scale of a chart. The server sends twelve
 * months and the amounts of the table ready (`/api/screens/months`); what the
 * site works out in the browser is worked out here, the same way. Nothing
 * here draws or talks to the server.
 */
import { currentMonth, type YearMonth } from './month.ts';
import { count, money } from './tx.ts';

/** A month of the chart at the top: what came in, went out and was saved. */
export type TrendMonth = { year: number; month: number; month_name: string; income: number; expense: number; savings: number };

/** A month of the two lower charts. `label` is its short name ("דצמ׳"). */
export type ChartMonth = { year: number; month: number; name: string; label: string };

export type TrendItem = { date: string; description?: string | null; amount: number };

export type TrendCategory = {
  key: string;
  name: string;
  icon?: string | null;
  /** What went on it in each of the months sent. */
  values: number[];
  /** Its transactions in each of those months. */
  items?: TrendItem[][] | null;
};

export type MemberSeries = { name: string; color: string; user_id?: string | null; values: number[] };

export type ArchiveMonth = {
  month: number; name: string; href: string; current: boolean;
  income: string; expense: string; savings: string; balance: string; deficit: boolean;
};

export type Verdict = { month_name: string; expense: string; avg: string; of: string; direction: 'up' | 'down' | 'same'; pct: number };

/** What `/api/screens/months` answers. */
export type Compare = {
  empty: boolean;
  verdict: Verdict | null;
  trend: TrendMonth[];
  cat_trend: { months: ChartMonth[]; categories: TrendCategory[] } | null;
  members: MemberSeries[] | null;
  /** Income by family member (added 15.12): `null` when income attribution is off. Absent from an older server. */
  members_income?: MemberSeries[] | null;
  years: { year: number; open: boolean; months: ArchiveMonth[] }[];
  recap: { year: number; title: string; sub: string };
};

/** Where the screen's data comes from, and under which it is held. */
export const COMPARE_PATH = '/api/screens/months';

export const COMPARE_TEXT = {
  title: 'השוואה בין חודשים',
  subtitle: 'החודש הנוכחי מול החודשים הקודמים',
  totals: 'הכנסות · הוצאות · חיסכון',
  totalsChart: 'השוואת הכנסות, הוצאות וחיסכון בין חודשים',
  income: 'הכנסות',
  expense: 'הוצאות',
  savings: 'חיסכון',
  balance: 'מאזן',
  month: 'חודש',
  ranges: 'טווח הגרפים',
  byCategory: 'הוצאות לפי קטגוריה',
  chooseCategory: 'בחירת קטגוריה',
  categoryChart: 'הוצאה בקטגוריה שנבחרה בכל חודש',
  byMember: 'לפי בן משפחה',
  left: 'כמה נשאר בכל חודש',
  leftChart: 'כמה נשאר בכל חודש אחרי הוצאות וחיסכון',
  memberKinds: 'הוצאות או הכנסות',
  avgExpense: 'ממוצע הוצאות',
  avg: 'ממוצע',
  dearestShort: 'הכי יקר',
  cheapest: 'הכי זול',
  best: 'הכי טוב',
  weakest: 'הכי חלש',
  perMonth: 'לחודש',
  memberIncomeChart: 'הכנסות של כל בן משפחה בכל חודש',
  memberChart: 'הוצאות של כל בן משפחה בכל חודש',
  average: 'ממוצע לחודש',
  dearest: 'החודש הכי יקר',
  thisMonth: 'החודש',
  none: '—',
  noItems: 'לא בוצעו עסקאות בקטגוריה בחודש זה',
  toMonth: 'לעמוד החודש',
  close: 'סגירה',
  empty: 'אין נתונים היסטוריים עדיין',
  emptySub: 'אחרי שתוסיפו עסקאות, יופיעו כאן החודשים זה מול זה',
  first: 'הוספת עסקה ראשונה',
} as const;

export type Range = 3 | 6 | 12;
export const RANGES: [Range, string][] = [[3, '3 חודשים'], [6, 'חצי שנה'], [12, 'שנה']];
export const DEFAULT_RANGE: Range = 6;

/** With three months or fewer there is nothing to choose between. */
export const rangesShown = (view: Pick<Compare, 'trend'>) => view.trend.length > 3;

// Short names under the bars: the full ones run into each other
const SHORT_MONTHS = ['', 'ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];

const shekels = (value: number) => `₪${money(Math.round(value))}`;

/** A piece of the sentence under the first title: plain, or strong, or strong and coloured. */
export type Piece = { text: string; strong?: boolean; tone?: 'deficit' | 'surplus' };

/**
 * Two lines, as on the site (Matan, 7.12): "הוצאות בנובמבר: ₪13,928", and under
 * it "ממוצע 3 חודשים: ₪14,126 · 12% יותר". It says what the sum is of: under
 * the title "הכנסות, הוצאות וחיסכון" a bare month name did not.
 */
export function verdictLine(verdict: Verdict): Piece[] {
  const pieces: Piece[] = [
    { text: `הוצאות ב${verdict.month_name}: ` },
    { text: `₪${verdict.expense}`, strong: true },
    { text: `\n${verdict.of}: ₪${verdict.avg}` },
  ];
  if (verdict.direction !== 'same') {
    const up = verdict.direction === 'up';
    pieces.push({ text: ' · ' }, { text: `${verdict.pct}% ${up ? 'יותר' : 'פחות'}`, strong: true, tone: up ? 'deficit' : 'surplus' });
  }
  return pieces;
}

/** A month of a chart: the bars that stand side by side in it, first in reading order. */
export type Group = { label: string; year: number; month: number; values: number[]; says: string };

/** The chart at the top: the last months of the range, each with its income, expenses and savings. */
export function totalsGroups(trend: TrendMonth[], range: number): Group[] {
  return trend.slice(-range).map((m) => ({
    label: SHORT_MONTHS[m.month] || m.month_name,
    year: m.year,
    month: m.month,
    values: [m.income, m.expense, m.savings],
    says: `${m.month_name} ${m.year}: ${COMPARE_TEXT.income} ${shekels(m.income)}, ${COMPARE_TEXT.expense} ${shekels(m.expense)}, ${COMPARE_TEXT.savings} ${shekels(m.savings)}`,
  }));
}

/** Which of `months` are over: the current one is not, and would pull an average down. */
function finished(months: YearMonth[], now: Date): number[] {
  const today = currentMonth(now);
  return months.flatMap((m, i) => (m.year < today.year || (m.year === today.year && m.month < today.month) ? [i] : []));
}

/** A category within the chosen range. */
export type InRange = {
  key: string;
  name: string;
  icon: string;
  months: ChartMonth[];
  values: number[];
  items: TrendItem[][];
  /** Over the months that are over; `null` when none is. */
  avg: number | null;
  max: number | null;
  maxLabel: string | null;
  /** This month so far; `null` when the last month sent is not this month. */
  current: number | null;
};

/**
 * A category in the chosen range: the values and transactions of the months
 * shown, and the average and the dearest month worked out again from the
 * months that are over (the site's `inRange`).
 */
export function categoryInRange(category: TrendCategory, allMonths: ChartMonth[], range: number, now: Date = new Date()): InRange {
  const months = allMonths.slice(-range);
  const off = allMonths.length - months.length;
  const values = category.values.slice(off);
  const items = (category.items ?? []).slice(off);
  const done = finished(months, now);
  const top = done.length ? done.reduce((a, b) => (values[b] > values[a] ? b : a)) : null;
  const today = currentMonth(now);
  const last = allMonths[allMonths.length - 1];
  const isNow = Boolean(months.length && last.year === today.year && last.month === today.month);
  return {
    key: category.key,
    name: category.name,
    icon: category.icon || '',
    months,
    values,
    items: months.map((_, i) => items[i] ?? []),
    avg: done.length ? done.reduce((sum, i) => sum + values[i], 0) / done.length : null,
    max: top !== null ? values[top] : null,
    maxLabel: top !== null ? months[top].name : null,
    current: isNow ? values[months.length - 1] : null,
  };
}

/**
 * The sentence over a category's chart (Matan, 15.12): the last month that
 * is over, against the same average written under the chart (the months of
 * the range that are over, that month among them), so the two agree. "על
 * מסעדות ובילויים הוצאתם בנובמבר 49% פחות מהממוצע". Nothing with fewer than
 * two months over, or with nothing spent before the last of them.
 */
export function categoryLine(c: InRange, now: Date = new Date()): Piece[] | null {
  const done = finished(c.months, now);
  if (done.length < 2) return null;
  const last = done[done.length - 1];
  const avg = c.avg ?? 0;
  // Nothing spent before it: "400% more" about a category that is new says nothing
  if (!(avg > 0) || !done.slice(0, -1).some((i) => c.values[i] > 0)) return null;
  const pct = Math.round(((c.values[last] - avg) / avg) * 100);
  const head: Piece[] = [{ text: 'על ' }, { text: c.name, strong: true }, { text: ` הוצאתם ב${c.months[last].name} ` }];
  // Within a few percent it is the same, not "2% more"
  if (Math.abs(pct) < 3) return [...head, { text: 'בערך כמו הממוצע' }];
  const up = pct > 0;
  return [...head, { text: `${Math.abs(pct)}% ${up ? 'יותר' : 'פחות'}`, strong: true, tone: up ? 'deficit' : 'surplus' }, { text: ' מהממוצע' }];
}

/** The category the screen opens on: the one an address asked for when it has a history here, else the first. */
export function openingCategory(categories: TrendCategory[], asked: string | undefined): string | null {
  if (!categories.length) return null;
  return asked && categories.some((c) => c.key === asked) ? asked : categories[0].key;
}

/**
 * A number under a chart (Matan, 15.12: "average / highest / lowest"): what
 * it is, the amount, and under it the month it was in or "לחודש". `tone`
 * colours the amount: the colour of expenses or of income, or a family
 * member's own.
 */
export type Stat = { label: string; value: string; sub: string; tone?: 'expense' | 'income'; color?: string };

/** The average, highest and lowest of `values` over the months of `months` that are over; `null` when none is. */
export function spread(values: number[], months: YearMonth[], now: Date = new Date()):
  { avg: number; high: number; low: number } | null {
  const done = finished(months, now);
  if (!done.length) return null;
  return {
    avg: done.reduce((sum, i) => sum + values[i], 0) / done.length,
    high: done.reduce((a, b) => (values[b] > values[a] ? b : a)),
    low: done.reduce((a, b) => (values[b] < values[a] ? b : a)),
  };
}

const monthName = (m: { name?: string; month_name?: string }) => m.name ?? m.month_name ?? '';

/** Average, dearest and cheapest month: under the chart of income, expenses and savings, and a category's. */
function costStats(values: number[], months: (YearMonth & { name?: string; month_name?: string })[], first: string, now: Date): Stat[] {
  const s = spread(values, months, now);
  return [
    { label: first, value: s ? shekels(s.avg) : COMPARE_TEXT.none, sub: COMPARE_TEXT.perMonth },
    { label: COMPARE_TEXT.dearestShort, value: s ? shekels(values[s.high]) : COMPARE_TEXT.none, sub: s ? monthName(months[s.high]) : '', tone: 'expense' },
    { label: COMPARE_TEXT.cheapest, value: s ? shekels(values[s.low]) : COMPARE_TEXT.none, sub: s ? monthName(months[s.low]) : '', tone: 'income' },
  ];
}

/** The numbers under the first chart: the expenses' average, and the dearest and cheapest months of the range. */
export function totalsStats(trend: TrendMonth[], range: number, now: Date = new Date()): Stat[] {
  const months = trend.slice(-range);
  return costStats(months.map((m) => m.expense), months, COMPARE_TEXT.avgExpense, now);
}

/** The numbers under a category's chart: its average, and its dearest and cheapest months. */
export function categoryStats(c: InRange, now: Date = new Date()): Stat[] {
  return costStats(c.values, c.months, COMPARE_TEXT.avg, now);
}

/** What was left of a month: what came in, less what went out and was saved. */
const leftOf = (m: TrendMonth) => m.income - m.expense - m.savings;

/** "כמה נשאר בכל חודש": a bar a month, under the line in a month of deficit. The last is lighter when it is not over. */
export function leftGroups(trend: TrendMonth[], range: number, now: Date = new Date()): { groups: Group[]; lighter: number | null } {
  const months = trend.slice(-range);
  const today = currentMonth(now);
  const last = months[months.length - 1];
  return {
    groups: months.map((m) => ({
      label: SHORT_MONTHS[m.month] || m.month_name, year: m.year, month: m.month, values: [leftOf(m)],
      says: `${m.month_name} ${m.year}: ${scaleLabel(leftOf(m))}`,
    })),
    lighter: last && last.year === today.year && last.month === today.month ? months.length - 1 : null,
  };
}

/** The numbers under it: the average left, and the best and weakest months. */
export function leftStats(trend: TrendMonth[], range: number, now: Date = new Date()): Stat[] {
  const months = trend.slice(-range);
  const values = months.map(leftOf);
  const s = spread(values, months, now);
  const tone = (value: number): Stat['tone'] => (value < 0 ? 'expense' : 'income');
  return [
    { label: COMPARE_TEXT.avg, value: s ? scaleLabel(s.avg) : COMPARE_TEXT.none, sub: COMPARE_TEXT.perMonth, tone: s ? tone(s.avg) : undefined },
    { label: COMPARE_TEXT.best, value: s ? scaleLabel(values[s.high]) : COMPARE_TEXT.none, sub: s ? months[s.high].month_name : '', tone: s ? tone(values[s.high]) : undefined },
    { label: COMPARE_TEXT.weakest, value: s ? scaleLabel(values[s.low]) : COMPARE_TEXT.none, sub: s ? months[s.low].month_name : '', tone: s ? tone(values[s.low]) : undefined },
  ];
}

/** Under the family members' chart: each one's average a month, in their colour. */
export function memberStats(series: MemberSeries[], allMonths: ChartMonth[], range: number, now: Date = new Date()): Stat[] {
  const months = allMonths.slice(-range);
  const off = allMonths.length - months.length;
  return series.map((member) => {
    const s = spread(member.values.slice(off), months, now);
    return { label: member.name, value: s ? shekels(s.avg) : COMPARE_TEXT.none, sub: COMPARE_TEXT.average, color: member.color };
  });
}

/** The kinds the family-members card switches between: those whose attribution is on and that have more than nobody. */
export function memberKinds(view: Pick<Compare, 'members' | 'members_income'>): { kind: 'expense' | 'income'; label: string; series: MemberSeries[] }[] {
  const kinds: { kind: 'expense' | 'income'; label: string; series: MemberSeries[] }[] = [];
  if (view.members && view.members.length > 1) kinds.push({ kind: 'expense', label: COMPARE_TEXT.expense, series: view.members });
  if (view.members_income && view.members_income.length) kinds.push({ kind: 'income', label: COMPARE_TEXT.income, series: view.members_income });
  return kinds;
}

/** A category's chart: one bar a month. The last is lighter when it is this month, which is not over. */
export function categoryGroups(c: InRange): { groups: Group[]; lighter: number | null } {
  return {
    groups: c.months.map((m, i) => ({
      label: m.label, year: m.year, month: m.month, values: [c.values[i]],
      says: `${m.name} ${m.year}: ${shekels(c.values[i])}`,
    })),
    lighter: c.current !== null ? c.months.length - 1 : null,
  };
}

/** What a touch on a month of a category's chart opens: its transactions in that month. */
export function monthSheet(c: InRange, index: number): {
  title: string; sub: string; month: YearMonth; rows: { day: string; text: string; amount: string }[];
} {
  const m = c.months[index];
  const items = c.items[index] ?? [];
  return {
    title: `${c.icon} ${c.name} · ${m.name} ${m.year}`.trim(),
    sub: items.length
      ? `${count(items.length, 'עסקה אחת', 'עסקאות')} · ${shekels(c.values[index])}`
      : COMPARE_TEXT.noItems,
    month: { year: m.year, month: m.month },
    rows: items.map((t) => ({
      day: `${t.date.slice(8, 10)}.${t.date.slice(5, 7)}`,
      text: t.description || c.name,
      amount: `-${shekels(t.amount)}`,
    })),
  };
}

/** The family members' chart: a bar for each of them in each month of the range. */
export function memberGroups(series: MemberSeries[], allMonths: ChartMonth[], range: number): Group[] {
  const months = allMonths.slice(-range);
  const off = allMonths.length - months.length;
  return months.map((m, i) => ({
    label: m.label, year: m.year, month: m.month,
    values: series.map((member) => member.values[off + i] ?? 0),
    says: `${m.name} ${m.year}: ${series.map((member) => `${member.name} ${shekels(member.values[off + i] ?? 0)}`).join(', ')}`,
  }));
}

/**
 * The scale of a chart whose tallest bar is `max`: a round top at or above
 * it, and the lines up to it. Four or five lines, at steps of 1, 2, 2.5 or 5
 * times a power of ten.
 */
export function scaleFor(max: number): { top: number; lines: number[] } {
  if (!(max > 0)) return { top: 1, lines: [0] };
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? 10 * power;
  // To the agora: a step such as 0.2 does not add up exactly
  const top = Math.round(Math.ceil(max / step - 1e-9) * step * 100) / 100;
  const lines: number[] = [];
  for (let value = 0; value <= top + step / 2; value += step) lines.push(Math.round(value * 100) / 100);
  return { top, lines };
}

/** A line of the scale, and the amount over a bar: "₪12,000". */
export const scaleLabel = (value: number) => `${value < 0 ? '-' : ''}₪${money(Math.abs(Math.round(value)))}`;
