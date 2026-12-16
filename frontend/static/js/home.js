/* The home page that loads its own data (`index_view.html`, the
 * frontend/backend split).
 *
 * The page arrives with no number in it. This file asks `/api/screens/home`
 * and builds the hero, the cards, the announcements and the rows from the
 * page's `<template>`s. Every amount and sentence arrives ready from the
 * server ("מתוך ₪11,527 הכנסות החודש", "₪350 מעל התקציב"): rounding and wording
 * are decided there, once.
 *
 * Three moments ask for the data:
 *   · the page opens;
 *   · the user arrives from another tab without a full load: the empty page
 *     was swapped in, and `sf:refreshed` says so;
 *   · something was saved (`softReload`): asked again and redrawn in place,
 *     with what is on screen staying until the new answer is here.
 *
 * Everything the user wrote (names, descriptions) is written with
 * `textContent`. The one piece of HTML is the "this week" card, which the
 * server renders from `_week_card.html`, exactly as it does when paging to an
 * earlier week (`/api/week`, swapped in by `core.js`).
 *
 * A failed first load says so and offers another try; it never shows an empty
 * home that reads as "no data" (see `DataUnavailable`). */
(function () {
const VIEW = 'homeView';
const byId = id => document.getElementById(id);
const slot = (root, name) => root.querySelector('[data-slot="' + name + '"]');
const clone = id => byId(id).content.cloneNode(true);
const make = (tag, cls, text) => {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
};

/* The balance as the app's `balanceView` (`lib/home.ts`, Matan, 7.12): words
 * a first-time visitor understands. With income: what is left, and a bar in
 * three parts, each with its word and share. In the red: the overrun, with
 * no minus sign (the title says it) and no "left" part. With no income yet:
 * what went out, and no bar. The amount is in the top's ink, red only for an
 * overrun, and it does not count up: the app shows it as it is. */
function balanceView(b) {
    const bar = b.bar, red = !!b.deficit;
    const view = {
        title: red ? 'חריגה החודש' : bar ? 'נשאר החודש' : b.label,
        amount: red ? b.amount.replace(/^-/, '') : b.amount,
        red: red, parts: null,
    };
    if (bar) {
        const spent = bar.spent != null ? bar.spent : bar.spent_width;
        const saved = bar.saved != null ? bar.saved : bar.saved_width;
        const left = Math.max(0, 100 - bar.spent_width - bar.saved_width);
        view.parts = [
            { kind: 'spent', width: bar.spent_width, text: 'הוצאות ' + spent + '%' },
            { kind: 'saved', width: bar.saved_width, text: 'חיסכון ' + saved + '%' },
        ];
        if (!red) view.parts.push({ kind: 'left', width: left, text: 'נשאר ' + left + '%' });
    }
    return view;
}

function fillHero(view) {
    byId('homeMonth').textContent = view.month_label;
    byId('homeStart').hidden = !view.new_family;
    const box = byId('homeBalance'), b = view.balance;
    box.hidden = !b;
    if (!b) return;
    const v = balanceView(b);
    byId('homeBalanceLabel').textContent = v.title;
    const amount = byId('homeBalanceAmount');
    amount.className = 'home-balance-amount' + (v.red ? ' deficit' : '');
    amount.textContent = v.amount;
    byId('homeBalanceSub').textContent = b.sub;

    const bar = byId('homeBar');
    bar.hidden = !v.parts;
    if (!v.parts) return;
    // A part with no width is not drawn, its word stays under the bar
    const track = bar.querySelector('.home-bar-track');
    track.replaceChildren.apply(track, v.parts.filter(p => p.width > 0).map(function (p) {
        const part = make('span', 'home-bar-part ' + p.kind);
        part.style.width = p.width + '%';
        return part;
    }));
    const legend = bar.querySelector('.home-bar-legend');
    legend.replaceChildren.apply(legend, v.parts.map(function (p) {
        const item = make('span', 'home-bar-key');
        item.append(make('span', 'home-bar-dot ' + p.kind), p.text);
        return item;
    }));
}

function recapCard(r) {
    const node = clone('tplRecap'), wrap = node.querySelector('.alert-wrap');
    wrap.dataset.alertKey = r.key;
    node.querySelector('.recap-card').setAttribute('aria-label', r.aria);
    // The button opens the month's full summary (`year-recap.js`)
    node.querySelector('.recap-more').dataset.monthRecap = r.month;
    slot(node, 'title').textContent = r.title;
    ['income', 'expense', 'savings'].forEach(function (k) { slot(node, k).textContent = r[k]; });
    const lines = slot(node, 'lines');
    if (r.diff) {
        const li = clone('tplRecapDiff'), cls = r.diff.good ? 'good' : 'bad';
        const icon = slot(li, 'icon');
        icon.classList.add(cls);
        icon.appendChild(clone(r.diff.good ? 'tplTrendDown' : 'tplTrendUp'));
        const amount = slot(li, 'amount');
        amount.className = cls;
        amount.removeAttribute('data-slot');
        amount.textContent = r.diff.amount;
        // Text nodes beside the marked words, as in `index.html`
        slot(li, 'line').append(' ' + r.diff.before);
        lines.appendChild(li);
    }
    if (r.top) {
        const li = clone('tplRecapTop');
        slot(li, 'icon').textContent = r.top.icon;
        slot(li, 'name').textContent = r.top.name;
        slot(li, 'line').append(r.top.total);
        lines.appendChild(li);
    }
    return node;
}

function announcements(view) {
    const out = [];
    if (view.recap) out.push(recapCard(view.recap));
    if (view.year) {
        const node = clone('tplYearCard');
        node.querySelector('.alert-wrap').dataset.alertKey = view.year.key;
        node.querySelector('.year-card').dataset.yearRecap = view.year.year;
        slot(node, 'title').textContent = view.year.title;
        out.push(node);
    }
    if (view.alerts.length) {
        const section = clone('tplAlerts').firstElementChild;
        view.alerts.forEach(function (a) {
            const node = clone('tplAlert');
            node.querySelector('.alert-wrap').dataset.alertKey = a.key;
            const card = node.querySelector('.alert-card');
            card.classList.add(a.severity);
            card.href = a.href;
            slot(node, 'text').textContent = a.text;
            section.appendChild(node);
        });
        out.push(section);
    }
    return out;
}

/* Alone in the family (Matan, 16.12): a card that invites someone, from the
 * first visit. "לא עכשיו" or ✕ folds it to one line, remembered on this device
 * (the closed notes' list, `core.js`); tapping the line opens the card again
 * for this visit. Someone joining: the server sends no `invite`, and both go. */
const INVITE_GONE = 'sf_dismissed_alerts';
let inviteOpen = false;     // the line was tapped: the card, until the next close
function inviteFolded(key) {
    try { return JSON.parse(localStorage.getItem(INVITE_GONE) || '[]').indexOf(key) !== -1; } catch (e) { return false; }
}
function foldInvite(key) {
    try {
        const list = JSON.parse(localStorage.getItem(INVITE_GONE) || '[]');
        if (list.indexOf(key) === -1) list.push(key);
        localStorage.setItem(INVITE_GONE, JSON.stringify(list.slice(-40)));
    } catch (e) { /* no storage: folded for this visit only */ }
}
function sendInvite(invite, btn) {
    const msg = window.sfInviteMessage(invite.code, invite.family_name);
    // On a phone, the system share sheet (WhatsApp directly); on desktop, or if
    // sharing failed, copy, as in settings
    const copy = function () {
        window.copyToClipboard(msg, btn).then(function (copied) {
            if (!copied) return;
            btn.textContent = '✓ ההזמנה הועתקה';
            setTimeout(function () { btn.textContent = 'הזמנת בן משפחה'; }, 2500);
        });
    };
    if (navigator.share) {
        navigator.share({ text: msg }).catch(function (err) {
            if (err && err.name === 'AbortError') return;     // the share sheet was closed
            copy();
        });
        return;
    }
    copy();
}
function drawInvite(invite) {
    const box = byId('homeInvite');
    box.replaceChildren();
    if (!invite) return;
    let folded = inviteFolded(invite.key);
    let wasFolded = folded;
    function draw(focus) {
        box.replaceChildren();
        if (folded && !inviteOpen) {
            const line = clone('tplInviteLine').firstElementChild;
            line.addEventListener('click', function () { inviteOpen = true; draw(true); });
            box.appendChild(line);
            if (focus) line.focus({ preventScroll: true });
            return;
        }
        const node = clone('tplInviteCard'), card = node.firstElementChild;
        const me = slot(node, 'initial');
        me.textContent = invite.initial;
        me.style.background = invite.color;
        const send = card.querySelector('.invite-card-send');
        send.addEventListener('click', function () { sendInvite(invite, send); });
        const close = function () {
            foldInvite(invite.key);
            folded = true;
            inviteOpen = false;
            draw(true);
        };
        card.querySelector('.invite-card-close').addEventListener('click', close);
        card.querySelector('.invite-card-later').addEventListener('click', close);
        box.appendChild(node);
        if (focus && wasFolded) send.focus({ preventScroll: true });
        wasFolded = folded;
    }
    draw(false);
}

function pinnedCard(p) {
    const node = clone('tplPinned');
    slot(node, 'icon').textContent = p.icon;
    const name = slot(node, 'name');
    name.href = p.href;
    name.textContent = p.name;
    const line = slot(node, 'line');
    if (!p.line) line.remove();
    else if (p.line.kind === 'over') {
        const over = make('span', 'deficit');
        over.append(make('b', '', p.line.amount), ' מעל התקציב');
        line.append(over, p.line.rest);
    } else {
        line.append(p.line.kind === 'savings' ? 'נחסכו ' : 'יצאו ', make('b', '', p.line.amount), p.line.rest);
    }
    const bar = slot(node, 'bar');
    if (!p.bar) bar.remove();
    else {
        if (p.bar.kind) bar.firstElementChild.className = p.bar.kind;
        bar.firstElementChild.style.width = p.bar.width + '%';
    }
    const add = slot(node, 'add');
    add.dataset.addToProject = p.id;
    add.setAttribute('aria-label', p.add_label);
    return node;
}

/* The week card: server HTML (see the top of this file), parsed the way
 * `core.js` parses a week it pages to */
function weekCard(html) {
    const tpl = document.createElement('template');
    tpl.innerHTML = html.trim();
    return tpl.content;
}

function upcomingCard(parts) {
    const card = clone('tplUpcoming').firstElementChild;
    parts.forEach(function (part) {
        const node = clone('tplUpcomingPart');
        slot(node, 'title').textContent = part.title;
        const total = slot(node, 'total');
        total.classList.add('is-' + part.kind);
        total.textContent = part.total;
        const list = slot(node, 'items');
        part.items.forEach(function (i) {
            const li = clone('tplUpcomingItem'), a = li.querySelector('a');
            a.href = i.href;
            if (i.soon) a.classList.add('is-soon');
            slot(li, 'day').textContent = i.day;
            slot(li, 'icon').textContent = i.icon;
            slot(li, 'name').append(' ' + i.name);
            slot(li, 'amount').textContent = i.amount;
            list.appendChild(li);
        });
        card.appendChild(node);
    });
    return card;
}

/* A `.cat-tx-row` with the same `data-*` as the month's rows: tapping it
 * opens editing through `transactions.js` with no extra code. Its face is
 * every list's (`sfTxFace`); the line under the name arrives whole from the
 * server (`meta`), and the label is the app's (`row.aria`). */
function recentRow(r) {
    const node = clone('tplRecentRow'), box = node.querySelector('.cat-tx-row');
    Object.keys(r.data).forEach(function (k) {
        box.dataset[k.replace(/_([a-z])/g, (m, c) => c.toUpperCase())] = r.data[k];
    });
    window.sfTxFace(box, { icon: r.icon, name: r.name, when: r.meta, owner: r.owner,
                           receipt: r.receipt, amount: r.amount }, r.data.type);
    box.setAttribute('aria-label', r.aria);
    return node;
}

function fill(view) {
    fillHero(view);
    const cards = byId('homeCards');
    cards.hidden = !view.cards;
    if (view.cards) ['income', 'expense', 'savings'].forEach(function (k) { slot(cards, k).textContent = view.cards[k]; });

    drawInvite(view.invite);
    const ann = byId('homeAnnouncements');
    ann.replaceChildren.apply(ann, announcements(view));
    const pinned = byId('homePinned');
    pinned.replaceChildren();
    if (view.pinned) pinned.appendChild(pinnedCard(view.pinned));
    const week = byId('homeWeek');
    week.replaceChildren();
    if (view.week_html) week.appendChild(weekCard(view.week_html));
    const upcoming = byId('homeUpcoming');
    upcoming.replaceChildren();
    if (view.upcoming) upcoming.appendChild(upcomingCard(view.upcoming));

    // The card with the rows, or in its place the card that says there are none
    const rows = view.recent || [];
    byId('homeRecent').hidden = !rows.length;
    byId('homeRecentEmpty').hidden = !view.recent || !!rows.length;
    const list = byId('homeRecentList');
    list.replaceChildren.apply(list, rows.map(recentRow));
}

/* Once per document, as the server-built page did as its scripts loaded:
 * "what's new", "a family member joined" and, after the onboarding wizard,
 * "how to add a family member" */
let welcomed = false;
function onceAPage(holder, view) {
    const info = byId('sfHomeInfo');
    if (info && info.dataset.pending && window.sfWhatsNew) {
        info.dataset.newFamily = view.info.new_family ? 'true' : 'false';
        info.dataset.me = view.info.me;
        info.dataset.family = view.info.family;
        info.dataset.members = JSON.stringify(view.info.members);
        delete info.dataset.pending;
        if (!window.sfWhatsNewDone) { window.sfWhatsNewDone = true; window.sfWhatsNew(info); }
    }
    // The URL asked for the invite once; a redraw after a save doesn't ask again
    if (holder.dataset.viewUrl.indexOf('welcome=') !== -1) {
        holder.dataset.viewUrl = holder.dataset.viewUrl.replace(/[?&]welcome=1/, '');
    }
    if (view.welcome && !welcomed && !byId('welcomeInvite') && window.sfWelcomeInvite) {
        welcomed = true;
        const sheet = clone('tplWelcomeInvite').firstElementChild;
        sheet.dataset.code = view.welcome.code;
        sheet.dataset.family = view.welcome.family_name;
        sheet.querySelector('#welcomeCode').textContent = view.welcome.code;
        (byId('sfPageExtras') || document.body).appendChild(sheet);
        window.sfWelcomeInvite(sheet);
    }
    // "New: phone notifications" (`js/push.js`), after the page's own sheets.
    // That file loads after this one, and the data can be here first: then it
    // finds `sfHomeShown` and announces by itself.
    window.sfHomeShown = { newFamily: !!view.info.new_family };
    if (window.sfPush && window.sfPush.announce) window.sfPush.announce(window.sfHomeShown.newFamily);
}

function ask(holder) {
    return window.sfViewData.get(holder.dataset.viewUrl)
        .then(function (r) {
            // 401: `auth-guard.js` is already sending the user to sign in
            if (r.status === 401) return null;
            // No family, or onboarding not finished: where the server says
            if (r.status === 409) {
                return r.json().catch(function () { return {}; }).then(function (d) {
                    window.location.replace(d.redirect || '/');
                    return null;
                });
            }
            if (!r.ok) throw new Error('HTTP ' + r.status);
            return r.json();
        });
}

/* `opening`: the data arrived while the page was opening, so this is its
 * entrance (`motion.js` brings the cards in, the balance counts up).
 * Otherwise it is what the server-built page got after a swap: `sf:refreshed`. */
function show(holder, view, opening) {
    fill(view);
    byId('homeBody').hidden = false;
    holder.dataset.filled = '1';
    holder.removeAttribute('aria-busy');
    onceAPage(holder, view);
    window.dispatchEvent(opening ? new CustomEvent('sf:view-entered', { detail: { root: holder } })
                                 : new CustomEvent('sf:refreshed'));
}

function load(opening) {
    const holder = byId(VIEW);
    if (!holder || holder.dataset.filled || holder.dataset.loading) return;
    holder.dataset.loading = '1';
    byId('homeError').hidden = true;
    // A tab visited a moment ago: its last answer at once (`sfViewData`), and
    // the new one drawn over it only if something changed
    const before = window.sfViewData.peek(holder.dataset.viewUrl);
    if (before) show(holder, before, opening);
    ask(holder)
        .then(function (view) {
            if (!view || byId(VIEW) !== holder) return;
            if (before && JSON.stringify(view) === JSON.stringify(before)) return;
            show(holder, view, opening && !before);
        })
        .catch(function () {
            // Even over a last answer already shown: a number that couldn't be
            // checked is not left looking fresh (see `sfViewData`)
            if (byId(VIEW) !== holder) return;
            byId('homeErrorText').textContent = window.sfNetError ? window.sfNetError() : 'נסו שוב';
            byId('homeError').hidden = false;
            holder.removeAttribute('aria-busy');
        })
        .finally(function () { delete holder.dataset.loading; });
}

// After a save (`softReload` in core.js): the same page, new numbers. A failure
// here is the caller's to handle: it falls back to a full load.
window.sfViews = window.sfViews || {};
window.sfViews[VIEW] = function () {
    const holder = byId(VIEW);
    if (!holder) return Promise.reject(new Error('no view'));
    return ask(holder).then(function (view) { if (view && byId(VIEW) === holder) show(holder, view, false); });
};

document.addEventListener('click', function (e) {
    if (e.target.closest && e.target.closest('#homeRetry')) load(false);
});
// The empty page was swapped in (a tab switch): fill it. One already filled
// raised this event itself, and is left alone.
window.addEventListener('sf:refreshed', function () { load(false); });
load(document.readyState === 'loading');
})();
