/* ═══ The chart ═══  (see chart-setup.js)
 * A block separate from "show more" below: when the library doesn't load, the
 * button still works.
 *
 * A function and not a block that runs as the file loads: on the page that
 * loads its own data (`months_view.html`, the frontend/backend split) there is
 * nothing to draw until `/api/screens/months` answers. See the end of the file. */
function sfMonthsCharts(SF_MONTHS_VIEW) {
if (!window.sfCharts.ready) return;

const TEXT_MUTED = window.sfCharts.muted;
const GRID_LINE  = window.sfCharts.grid;

const trendData = SF_MONTHS_VIEW.trend;
// The range of both charts: 3 / 6 / 12 months (idea 24). Each chart registers
// here how it updates, and the buttons call all of them.

let RANGE = 6;
const rangeListeners = [];
const SHORT_MONTHS = ['', 'ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
// The app's bar colours (`BAR_COLORS` in theme.ts)
const INCOME = '#2E8B62', EXPENSE = '#C6513F', SAVINGS = '#B8902F';
const shekels = v => (v < 0 ? '-' : '') + '₪' + window.sfMoney(Math.abs(Math.round(v)));

/* The numbers under each chart (Matan, 15.12, as in the app's
 * `lib/compare.ts`): the average, highest and lowest of the months of the
 * range that are over. The current month isn't, and would pull them down. */
function finishedOf(ms) {
    const now = new Date(), ty = now.getFullYear(), tm = now.getMonth() + 1;
    return ms.map((m, i) => (m.year < ty || (m.year === ty && m.month < tm)) ? i : -1).filter(i => i >= 0);
}
function spread(values, ms) {
    const done = finishedOf(ms);
    if (!done.length) return null;
    return {
        avg: done.reduce((a, i) => a + values[i], 0) / done.length,
        high: done.reduce((a, b) => values[b] > values[a] ? b : a),
        low: done.reduce((a, b) => values[b] < values[a] ? b : a),
    };
}
const nameOf = m => m.name || m.month_name || '';
/** Average, dearest and cheapest month: under the first chart and under a category's. */
function costStats(values, ms, first) {
    const s = spread(values, ms);
    return [
        { label: first, value: s ? shekels(s.avg) : '—', sub: 'לחודש' },
        { label: 'הכי יקר', value: s ? shekels(values[s.high]) : '—', sub: s ? nameOf(ms[s.high]) : '', tone: 'expense' },
        { label: 'הכי זול', value: s ? shekels(values[s.low]) : '—', sub: s ? nameOf(ms[s.low]) : '', tone: 'income' },
    ];
}
/** A row of numbers: what each is, the amount, and the month or "לחודש" under it. Text only. */
function showStats(el, stats) {
    if (!el) return;
    el.replaceChildren.apply(el, stats.map(function (st) {
        const cell = document.createElement('div');
        const k = document.createElement('span');
        k.className = 'k';
        k.textContent = st.label;
        const b = document.createElement('b');
        b.className = 'num' + (st.tone ? ' ' + st.tone : '');
        if (st.color) b.style.color = st.color;
        b.textContent = st.value;
        const sub = document.createElement('span');
        sub.className = 's';
        sub.textContent = st.sub || '';
        cell.append(k, b, sub);
        return cell;
    }));
}

// ── Month comparison ──

if (trendData.length > 0) {
    let last6 = trendData.slice(-RANGE);      // the name is left over from the "6 months" days; this is the chosen range
    const ctx = document.getElementById('compareChart');
    if (ctx) {
        const compareChart = new Chart(ctx, {
            type: 'bar',
            data: {
                // Short names under the bars: at font size 13 the full ones
                // stuck together ("אוגוסטספטמבר"). The full name is in the
                // tooltip when a bar is tapped.

                labels: last6.map(d => SHORT_MONTHS[d.month] || d.month_name),
                // In reverse order: Chart.js lays out the bars in each month
                // left to right, and this way income comes out on the right, as
                // in the legend and in Hebrew reading

                datasets: [
                    {
                        label:           'חיסכון',
                        data:            last6.map(d => d.savings),
                        backgroundColor: SAVINGS,
                        borderRadius:    5,
                        categoryPercentage: 0.86,   // wide bars, less space between months
                        barPercentage:      0.92,
                    },
                    {
                        label:           'הוצאות',
                        data:            last6.map(d => d.expense),
                        backgroundColor: EXPENSE,
                        borderRadius:    5,
                        categoryPercentage: 0.86,   // wide bars, less space between months
                        barPercentage:      0.92,
                    },
                    {
                        label:           'הכנסות',
                        data:            last6.map(d => d.income),
                        backgroundColor: INCOME,
                        borderRadius:    5,
                        categoryPercentage: 0.86,   // wide bars, less space between months
                        barPercentage:      0.92,
                    }
                ]
            },
            options: {
                responsive:          true,
                maintainAspectRatio: false,
                // Tapping a month in the chart opens it, like a table row (Matan,
                // 30.9, idea 10). By the whole column and not just the bar that
                // was hit: ₪0 savings has nothing to hit, and a finger is wider
                // than one bar

                onClick: function (evt, _els, chart) {
                    const hit = chart.getElementsAtEventForMode(evt, 'index', { intersect: false }, true);
                    if (!hit.length) return;
                    const d = last6[hit[0].index];
                    window.location.href = '/month?year=' + d.year + '&month=' + d.month;
                },
                onHover: function (evt, els) {
                    evt.native.target.style.cursor = els.length ? 'pointer' : 'default';
                },
                plugins: {
                    legend: {
                        display:  true,
                        position: 'bottom',
                        labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 18, font: { size: 14 }, color: TEXT_MUTED }
                    },
                    tooltip: {
                        callbacks: {
                            title: items => last6[items[0].dataIndex].month_name,
                            label: c => ` ${c.dataset.label}: ₪${window.sfMoney(c.parsed.y)}`
                        }
                    }
                },
                // Right to left (Matan, 30.9): the old month on the right and the
                // new on the left, as Hebrew reads, and the amount scale on the
                // right side

                scales: {
                    x: { reverse: true, grid: { display: false },
                         // Straight names, not slanted: slanted ones get cut at the edge

                         ticks: { font: { size: 13 }, maxRotation: 0, autoSkip: false } },
                    y: {
                        position: 'right',
                        grid: { color: GRID_LINE },
                        ticks: { font: { size: 13 }, callback: v => '₪' + v.toLocaleString('en-US') }
                    }
                }
            }
        });
        const totalsStats = () => showStats(document.getElementById('totalsStats'),
            costStats(last6.map(d => d.expense), last6, 'ממוצע הוצאות'));
        totalsStats();
        rangeListeners.push(function () {
            last6 = trendData.slice(-RANGE);
            compareChart.data.labels = last6.map(d => SHORT_MONTHS[d.month] || d.month_name);
            compareChart.data.datasets[0].data = last6.map(d => d.savings);
            compareChart.data.datasets[1].data = last6.map(d => d.expense);
            compareChart.data.datasets[2].data = last6.map(d => d.income);
            compareChart.update();
            totalsStats();
        });
    }
}

// ── What was left of each month (Matan, 15.12) ──
// Income less expenses and savings: a bar a month, under the line in a month
// of deficit, the current month lighter. The amount over each bar.

const leftCanvas = document.getElementById('leftChart');
if (trendData.length > 0 && leftCanvas) {
    let shown = trendData.slice(-RANGE);
    const leftOf = d => d.income - d.expense - d.savings;
    const isNowMonth = d => { const n = new Date(); return d.year === n.getFullYear() && d.month === n.getMonth() + 1; };
    const colors = () => shown.map(function (d) {
        const v = leftOf(d), now = isNowMonth(d);
        return v < 0 ? (now ? 'rgba(198,81,63,0.4)' : EXPENSE) : (now ? 'rgba(46,139,98,0.4)' : INCOME);
    });
    const amounts = {
        id: 'sfLeftAmounts',
        afterDatasetsDraw: function (chart) {
            const ctx = chart.ctx, meta = chart.getDatasetMeta(0);
            ctx.save();
            ctx.fillStyle = TEXT_MUTED;
            ctx.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
            ctx.textAlign = 'center';
            meta.data.forEach(function (bar, i) {
                const v = chart.data.datasets[0].data[i];
                if (v) ctx.fillText(shekels(v), bar.x, v < 0 ? bar.y + 16 : bar.y - 6);
            });
            ctx.restore();
        },
    };
    const leftChart = new Chart(leftCanvas, {
        type: 'bar',
        data: { labels: shown.map(d => SHORT_MONTHS[d.month] || d.month_name),
                datasets: [{ label: 'נשאר', data: shown.map(leftOf), backgroundColor: colors(), borderRadius: 5,
                             categoryPercentage: 0.86, barPercentage: 0.8 }] },
        options: {
            responsive: true, maintainAspectRatio: false,
            layout: { padding: { top: 20, bottom: 4 } },
            onClick: function (evt, _els, chart) {
                const hit = chart.getElementsAtEventForMode(evt, 'index', { intersect: false }, true);
                if (!hit.length) return;
                const d = shown[hit[0].index];
                window.location.href = '/month?year=' + d.year + '&month=' + d.month;
            },
            onHover: function (evt, els) { evt.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
            plugins: { legend: { display: false }, tooltip: { enabled: false } },
            scales: {
                x: { reverse: true, grid: { display: false }, ticks: { font: { size: 13 }, maxRotation: 0, autoSkip: false } },
                y: { display: false, grid: { display: false } },
            },
        },
        plugins: [amounts],
    });
    function leftStats() {
        const values = shown.map(leftOf), s = spread(values, shown);
        const tone = v => v < 0 ? 'expense' : 'income';
        showStats(document.getElementById('leftStats'), [
            { label: 'ממוצע', value: s ? shekels(s.avg) : '—', sub: 'לחודש', tone: s ? tone(s.avg) : '' },
            { label: 'הכי טוב', value: s ? shekels(values[s.high]) : '—', sub: s ? shown[s.high].month_name : '', tone: s ? tone(values[s.high]) : '' },
            { label: 'הכי חלש', value: s ? shekels(values[s.low]) : '—', sub: s ? shown[s.low].month_name : '', tone: s ? tone(values[s.low]) : '' },
        ]);
    }
    function scaleLeft() {
        const values = shown.map(leftOf);
        const hi = Math.max(0, ...values), lo = Math.min(0, ...values);
        leftChart.options.scales.y.suggestedMax = hi * 1.12;
        leftChart.options.scales.y.suggestedMin = lo * 1.12;
    }
    scaleLeft();
    leftChart.update();
    leftStats();
    if (document.fonts && document.fonts.load) {
        document.fonts.load('600 12px Rubik').then(function () { leftChart.draw(); }, function () {});
    }
    rangeListeners.push(function () {
        shown = trendData.slice(-RANGE);
        leftChart.data.labels = shown.map(d => SHORT_MONTHS[d.month] || d.month_name);
        leftChart.data.datasets[0].data = shown.map(leftOf);
        leftChart.data.datasets[0].backgroundColor = colors();
        scaleLeft();
        leftChart.update();
        leftStats();
    });
}

// ── By category (Matan, 30.9) ──
// The same months as the chart above, right to left like it. The amount above
// each bar, a dashed line at the average, and the current month lighter: it
// isn't over yet.

const catTrend = SF_MONTHS_VIEW.cat_trend;
const catCanvas = document.getElementById('categoryChart');
if (catTrend && catTrend.categories.length && catCanvas) {
    const allMonths = catTrend.months;              // 12; the last ones are shown by the range
    let months = allMonths.slice(-RANGE);
    const money = v => '₪' + window.sfMoney(Math.round(v));
    const isNow = months.length && (function () {
        const d = new Date(), last = allMonths[allMonths.length - 1];
        return last.year === d.getFullYear() && last.month === d.getMonth() + 1;
    })();
    const BAR = EXPENSE, BAR_NOW = 'rgba(198,81,63,0.4)';
    function barColors() {
        return months.map((m, i) => (isNow && i === months.length - 1) ? BAR_NOW : BAR);
    }

    /* The category in the chosen range: the values and transactions of the months
     * shown, and the average and the most expensive month recomputed from the
     * finished months, as in `category_trend` on the server (the current month
     * isn't over yet and would pull the average down). */
    function inRange(c) {
        const n = months.length, off = allMonths.length - n;
        const values = c.values.slice(off), items = (c.items || []).slice(off);
        const now = new Date(), ty = now.getFullYear(), tm = now.getMonth() + 1;
        const finished = months.map((m, i) => (m.year < ty || (m.year === ty && m.month < tm)) ? i : -1)
                               .filter(i => i >= 0);
        const done = finished.map(i => values[i]);
        const top = finished.length ? finished.reduce((a, b) => values[b] > values[a] ? b : a) : null;
        return {
            key: c.key, name: c.name, icon: c.icon, values: values, items: items,
            avg: done.length ? done.reduce((a, b) => a + b, 0) / done.length : null,
            max: top !== null ? values[top] : null,
            max_label: top !== null ? months[top].name : null,
            current: isNow ? values[n - 1] : null,
        };
    }

    // The amount above each bar, without a plugin: one line that draws after
    // the bars

    const valuesOnTop = {
        id: 'sfValuesOnTop',
        afterDatasetsDraw: function (chart) {
            const ctx = chart.ctx, meta = chart.getDatasetMeta(0);
            ctx.save();
            ctx.fillStyle = TEXT_MUTED;
            ctx.font = '600 12px ' + getComputedStyle(document.body).fontFamily;
            ctx.textAlign = 'center';
            meta.data.forEach(function (bar, i) {
                const v = chart.data.datasets[0].data[i];
                if (v > 0) ctx.fillText('₪' + Math.round(v).toLocaleString('en-US'), bar.x, bar.y - 6);
            });
            ctx.restore();
        },
    };

    const chart = new Chart(catCanvas, {
        type: 'bar',
        data: {
            labels: months.map(m => m.label),
            datasets: [
                { label: 'הוצאה', data: [], borderRadius: 5,
                  backgroundColor: barColors(),
                  categoryPercentage: 0.86, barPercentage: 0.8, order: 2 },
                { type: 'line', label: 'ממוצע', data: [], borderColor: TEXT_MUTED, borderWidth: 1.2,
                  borderDash: [4, 4], pointRadius: 0, pointHitRadius: 0, fill: false, order: 1 },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            layout: { padding: { top: 20 } },
            plugins: {
                legend: { display: false },
                // No floating label (Matan, 1.10): the amount is already written
                // above the bar, and tapping the bar opens the sheet.

                tooltip: { enabled: false },
            },
            scales: {
                x: { reverse: true, grid: { display: false },
                     ticks: { font: { size: 13 }, maxRotation: 0, autoSkip: false } },
                y: { display: false, beginAtZero: true, grid: { display: false } },
            },
        },
        plugins: [valuesOnTop],
    });
    // The amounts above the bars are drawn in Rubik 600, which the page may not
    // have loaded yet: they came out in the fallback face. Once it is in, again.
    if (document.fonts && document.fonts.load) {
        document.fonts.load('600 12px Rubik').then(function () { chart.draw(); }, function () {});
    }

    // ── Tapping a month's bar: a sheet with the category's expenses in that
    // month (Matan, 30.9) ──

    let sheet = null;
    function closeSheet() {
        if (sheet) { sheet.remove(); sheet = null; }
        catCanvas.focus && catCanvas.focus({ preventScroll: true });
    }
    function openMonth(i) {
        if (!current) return;
        const m = months[i];
        const items = (current.items || [])[i] || [];
        if (sheet) sheet.remove();
        sheet = document.createElement('div');
        sheet.className = 'color-sheet cat-month-sheet';
        sheet.setAttribute('role', 'dialog');
        sheet.setAttribute('aria-modal', 'true');
        sheet.setAttribute('aria-labelledby', 'catMonthTitle');
        const card = document.createElement('div');
        card.className = 'color-sheet-card';
        const title = document.createElement('p');
        title.className = 'color-sheet-title';
        title.id = 'catMonthTitle';
        title.textContent = current.icon + ' ' + current.name + ' · ' + m.name + ' ' + m.year;
        const sub = document.createElement('p');
        sub.className = 'color-sheet-hint';
        sub.textContent = items.length
            ? window.sfCount(items.length, 'עסקה אחת', 'עסקאות') + ' · ' + money(current.values[i])
            : 'לא בוצעו עסקאות בקטגוריה בחודש זה';
        card.append(title, sub);
        if (items.length) {
            const ul = document.createElement('ul');
            ul.className = 'cat-month-list';
            items.forEach(function (t) {
                const li = document.createElement('li');
                const d = document.createElement('span');
                d.className = 'cat-month-date';
                d.textContent = t.date.slice(8, 10) + '.' + t.date.slice(5, 7);
                const n = document.createElement('span');
                n.className = 'cat-month-desc';
                n.textContent = t.description || current.name;
                const a = document.createElement('span');
                a.className = 'cat-month-amount';
                a.textContent = '-' + money(t.amount);
                li.append(d, n, a);
                ul.appendChild(li);
            });
            card.appendChild(ul);
        }
        const actions = document.createElement('div');
        actions.className = 'edit-actions';
        const link = document.createElement('a');
        link.className = 'btn-sm btn-ghost';
        // To the top of the page, not the breakdown (Matan, 1.10): there it
        // opened cut off at the top

        link.href = '/month?year=' + m.year + '&month=' + m.month;
        link.textContent = 'לעמוד החודש';
        const close = document.createElement('button');
        close.type = 'button';
        close.className = 'btn-sm btn-primary';
        close.textContent = 'סגירה';
        close.addEventListener('click', closeSheet);
        actions.append(close, link);
        card.appendChild(actions);
        sheet.appendChild(card);
        sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });
        document.body.appendChild(sheet);
        close.focus({ preventScroll: true });
    }
    // By the whole column, like in the chart above: a month with no expense
    // opens too and says so

    chart.options.onClick = function (evt) {
        const hit = chart.getElementsAtEventForMode(evt, 'index', { intersect: false }, true);
        if (hit.length) openMonth(hit[0].index);
    };
    chart.options.onHover = function (evt, els) {
        evt.native.target.style.cursor = els.length ? 'pointer' : 'default';
    };
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && sheet) closeSheet();
    });

    const stats = document.getElementById('catTrendStats');
    /* The sentence over the chart (Matan, 15.12; `categoryLine` in the app's
     * lib/compare.ts): the last month that is over against the same average
     * written under the chart, so the two agree. Text only: a category's name
     * is the user's. */
    const line = document.getElementById('catTrendLine');
    function categoryLine(c) {
        const done = finishedOf(months);
        const avg = c.avg || 0;
        if (!line) return;
        // Nothing spent before it: "400% more" about a new category says nothing
        if (done.length < 2 || !(avg > 0) || !done.slice(0, -1).some(i => c.values[i] > 0)) { line.hidden = true; return; }
        const last = done[done.length - 1];
        const pct = Math.round((c.values[last] - avg) / avg * 100);
        const strong = (text, cls) => { const b = document.createElement('b'); b.textContent = text; if (cls) b.className = cls; return b; };
        line.replaceChildren('על ', strong(c.name), ' הוצאתם ב' + months[last].name + ' ');
        if (Math.abs(pct) < 3) line.append('בערך כמו הממוצע');
        else {
            const up = pct > 0;
            line.append(strong(Math.abs(pct) + '% ' + (up ? 'יותר' : 'פחות'), up ? 'deficit' : 'surplus'), ' מהממוצע');
        }
        line.hidden = false;
    }
    let current = null;
    function show(key) {
        const c = inRange(catTrend.categories.find(x => x.key === key) || catTrend.categories[0]);
        current = c;
        chart.data.datasets[0].data = c.values;
        // The average line across the whole chart width; without a finished
        // month there is no average

        chart.data.datasets[1].data = c.avg == null ? [] : c.values.map(() => c.avg);
        chart.options.scales.y.suggestedMax = Math.max.apply(null, c.values) * 1.12;
        chart.update();
        // Average, dearest and cheapest month, as under the first chart (Matan, 15.12)
        showStats(stats, costStats(c.values, months, 'ממוצע'));
        categoryLine(c);
    }
    // Arriving from a category on the month page (`?cat=<id>`, idea 23): it is
    // the selected one. A category with no history here: stay on the first.

    let wanted = null;
    try { wanted = new URLSearchParams(location.search).get('cat'); } catch (err) { /* old browser */ }
    const fromMonth = wanted && catTrend.categories.some(x => x.key === wanted) ? wanted : null;
    show(fromMonth || catTrend.categories[0].key);
    rangeListeners.push(function () {
        months = allMonths.slice(-RANGE);
        chart.data.labels = months.map(m => m.label);
        chart.data.datasets[0].backgroundColor = barColors();
        show(current ? current.key : catTrend.categories[0].key);
    });
    if (fromMonth) {
        document.querySelectorAll('.cat-trend-chips .tx-cat-chip').forEach(function (b) {
            const on = b.dataset.key === fromMonth;
            b.classList.toggle('active', on);
            b.setAttribute('aria-pressed', on ? 'true' : 'false');
            if (on && b.scrollIntoView) b.scrollIntoView({ block: 'nearest', inline: 'center' });
        });
    }

    document.addEventListener('click', function (e) {
        const chip = e.target.closest && e.target.closest('.cat-trend-chips .tx-cat-chip');
        if (!chip) return;
        document.querySelectorAll('.cat-trend-chips .tx-cat-chip').forEach(function (b) {
            b.classList.toggle('active', b === chip);
            b.setAttribute('aria-pressed', b === chip ? 'true' : 'false');
        });
        show(chip.dataset.key);
    });
}



// ── By family member over the months (Matan, 3.10, idea 15; income too, 15.12) ──
// A bar per family member per month, in their fixed colour; the same range as
// the other charts. A switch between their expenses and their income, when
// both are attributed. Below, each one's monthly average, from the finished
// months (as in the category chart).

const memberKinds = [];
if (SF_MONTHS_VIEW.members && SF_MONTHS_VIEW.members.length > 1) memberKinds.push({ kind: 'expense', series: SF_MONTHS_VIEW.members });
if (SF_MONTHS_VIEW.members_income && SF_MONTHS_VIEW.members_income.length) memberKinds.push({ kind: 'income', series: SF_MONTHS_VIEW.members_income });
const memberCanvas = document.getElementById('memberTrendChart');
if (memberKinds.length && memberCanvas && SF_MONTHS_VIEW.cat_trend) {
    let memberSeries = memberKinds[0].series;
    const allM = SF_MONTHS_VIEW.cat_trend.months;            // the same 12 months that were sent
    const shownMonths = () => allM.slice(-RANGE);
    const off = () => allM.length - shownMonths().length;
    function datasets() {
        // In reverse order: within each month Chart.js lays out left to right,
        // so the first in the list comes out on the right

        return memberSeries.slice().reverse().map(m => ({
            label: m.name, data: m.values.slice(off()), backgroundColor: m.color,
            borderRadius: 4, categoryPercentage: 0.86, barPercentage: 0.9,
        }));
    }
    function averages() {
        const ms = shownMonths();
        showStats(document.getElementById('memberStats'), memberSeries.map(function (m) {
            const st = spread(m.values.slice(off()), ms);
            return { label: m.name, value: st ? shekels(st.avg) : '—', sub: 'ממוצע לחודש', color: m.color };
        }));
    }
    const memberChart = new Chart(memberCanvas, {
        type: 'bar',
        data: { labels: shownMonths().map(m => m.label), datasets: datasets() },
        options: {
            responsive: true, maintainAspectRatio: false,
            onClick: function (evt, _els, chart) {
                const hit = chart.getElementsAtEventForMode(evt, 'index', { intersect: false }, true);
                if (!hit.length) return;
                const m = shownMonths()[hit[0].index];
                window.location.href = '/month?year=' + m.year + '&month=' + m.month;
            },
            onHover: function (evt, els) { evt.native.target.style.cursor = els.length ? 'pointer' : 'default'; },
            plugins: {
                legend: { display: true, position: 'bottom',
                          labels: { usePointStyle: true, pointStyle: 'circle', boxWidth: 8, boxHeight: 8, padding: 18, font: { size: 14 }, color: TEXT_MUTED } },
                tooltip: { callbacks: {
                    title: items => shownMonths()[items[0].dataIndex].name,
                    label: c => ' ' + c.dataset.label + ': ₪' + window.sfMoney(c.parsed.y) } },
            },
            scales: {
                x: { reverse: true, grid: { display: false },
                     ticks: { font: { size: 13 }, maxRotation: 0, autoSkip: false } },
                y: { position: 'right', grid: { color: GRID_LINE },
                     ticks: { font: { size: 13 }, callback: v => '₪' + v.toLocaleString('en-US') } },
            },
        },
    });
    averages();
    function redraw() {
        memberChart.data.labels = shownMonths().map(m => m.label);
        memberChart.data.datasets = datasets();
        memberChart.update();
        averages();
    }
    rangeListeners.push(redraw);
    // The switch: shown only when both kinds are there
    const kinds = document.getElementById('memberKinds');
    if (kinds && memberKinds.length > 1) {
        kinds.hidden = false;
        kinds.addEventListener('click', function (e) {
            const btn = e.target.closest('button[data-kind]');
            if (!btn || btn.getAttribute('aria-pressed') === 'true') return;
            kinds.querySelectorAll('button[data-kind]').forEach(function (b) {
                b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
                b.classList.toggle('active', b === btn);
            });
            memberSeries = memberKinds.find(k => k.kind === btn.dataset.kind).series;
            memberCanvas.setAttribute('aria-label', btn.dataset.kind === 'income'
                ? 'הכנסות של כל בן משפחה בכל חודש' : 'הוצאות של כל בן משפחה בכל חודש');
            redraw();
        });
    }
    if (memberKinds[0].kind === 'income') memberCanvas.setAttribute('aria-label', 'הכנסות של כל בן משפחה בכל חודש');
}
// ── The range buttons ──

document.addEventListener('click', function (e) {
    const btn = e.target.closest && e.target.closest('.range-chip');
    if (!btn) return;
    const n = Number(btn.dataset.range);
    if (!n || n === RANGE) return;
    RANGE = n;
    document.querySelectorAll('.range-chip').forEach(function (b) {
        const on = b === btn;
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    rangeListeners.forEach(function (fn) { fn(); });
});
}


/* ═══ The page's interactivity ═══ */
(function () {

// A tap anywhere on the row opens the month. The link itself (the month name) is
// what the keyboard and screen reader meet; the row only enlarges the tap area
// for a finger.

document.addEventListener('click', function (e) {
    const row = e.target.closest('.months-table tr.month-row[data-href]');
    if (!row || e.target.closest('a')) return;
    window.location.href = row.dataset.href;
});
})();


/* ═══ Where the data comes from ═══
 *
 * The page (`months_view.html`) arrives with no numbers in it. Ask
 * `/api/screens/months`, fill the page in, and only then draw.
 *
 * Everything is written with `textContent`: a category's name is the user's
 * own text. A failed request says so and offers another try; it never leaves a
 * page that looks like "no data" (see `DataUnavailable` on the server). */
(function () {
const holder = document.getElementById('monthsView');
if (!holder) return;

// Opening the page, or arriving from another tab without a full load? The
// first is an entrance (`motion.js` brings the cards in); the second is what
// the server-built page got after a tab switch: `sf:refreshed`.
const opening = document.readyState === 'loading';
function announce() {
    window.dispatchEvent(opening ? new CustomEvent('sf:view-entered', { detail: { root: holder } })
                                 : new CustomEvent('sf:refreshed'));
}

const byId = id => document.getElementById(id);
const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
};

function fill(view) {
    // No sentences for now (Matan, 15.12): which come back is decided card by card.
    // The range: at the top, for every chart
    const ranges = view.trend.length > 3;
    holder.querySelector('.range-chips').hidden = !ranges;
    byId('monthsBody').classList.toggle('has-range', ranges);

    const cats = view.cat_trend ? view.cat_trend.categories : [];
    if (cats.length) {
        const chips = holder.querySelector('.cat-trend-chips');
        cats.forEach(function (c, i) {
            const chip = make('button', 'date-chip tx-cat-chip' + (i ? '' : ' active'), c.icon + ' ' + c.name);
            chip.type = 'button';
            chip.dataset.key = c.key;
            chip.setAttribute('aria-pressed', i ? 'false' : 'true');
            chips.appendChild(chip);
        });
        byId('cat-trend').hidden = false;
    }
    if ((view.members && view.members.length > 1) || (view.members_income && view.members_income.length)) {
        byId('memberTrendCard').hidden = false;
    }

    const archive = byId('monthsArchive');
    const yearTpl = byId('tplYearBlock').content, rowTpl = byId('tplMonthRow').content;
    view.years.forEach(function (y) {
        const block = yearTpl.cloneNode(true);
        block.querySelector('details').open = y.open;
        block.querySelector('[data-slot="year"]').textContent = y.year;
        const body = block.querySelector('tbody');
        y.months.forEach(function (m) {
            const row = rowTpl.cloneNode(true), tr = row.querySelector('tr');
            tr.dataset.href = m.href;
            const link = row.querySelector('[data-slot="name"]');
            link.href = m.href;
            link.textContent = m.name;
            if (m.current) {
                tr.classList.add('is-current');
                link.after(' ', make('span', 'current-month-badge', 'החודש'));
            }
            ['income', 'expense', 'savings', 'balance'].forEach(function (k) {
                row.querySelector('[data-slot="' + k + '"]').textContent = m[k];
            });
            row.querySelector('[data-slot="balance"]').classList.add(m.deficit ? 'deficit' : 'surplus');
            body.appendChild(row);
        });
        archive.appendChild(block);
    });

    byId('monthsRecap').dataset.yearRecap = view.recap.year;
    byId('monthsRecapTitle').textContent = view.recap.title;
    byId('monthsRecapSub').textContent = view.recap.sub;
}

function failed() {
    byId('monthsErrorText').textContent = window.sfNetError ? window.sfNetError() : 'נסו שוב';
    byId('monthsError').hidden = false;
    holder.removeAttribute('aria-busy');
}

function load() {
    byId('monthsError').hidden = true;
    holder.setAttribute('aria-busy', 'true');
    window.sfViewData.get(holder.dataset.viewUrl)
        .then(function (r) {
            // 401: `auth-guard.js` is already sending the user to sign in
            if (r.status === 401) return null;
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        })
        .then(function (view) {
            if (!view) return;
            holder.removeAttribute('aria-busy');
            if (view.empty) { byId('monthsEmpty').hidden = false; announce(); return; }
            fill(view);
            // Shown before drawing: Chart.js measures the canvas, and a hidden one is 0×0
            byId('monthsBody').hidden = false;
            sfMonthsCharts(view);
            announce();
        })
        .catch(failed);
}

byId('monthsRetry').addEventListener('click', load);
load();
})();
