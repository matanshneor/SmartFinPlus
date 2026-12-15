/* A loading skeleton (Matan, 30.9, round 6, item 14).
 *
 * Moving between pages is a full load. On a slow network (train, lift) the tap
 * did nothing visible until the next page arrived, and it wasn't clear whether
 * it registered. Now, if after a quarter of a second we haven't left yet, a
 * skeleton in the shape of the destination page appears. On a fast network it
 * doesn't appear at all, so it doesn't flash for nothing.
 *
 * It doesn't speed anything up. It says "got it, on the way". */
(function () {
    const DELAY = 250;
    let timer = null, overlay = null;

    // The shape per page: how tall its top stands while loading, and how many
    // cards. The app's loading screen (`ScreenSkeleton`, Ivory, 15.12): an
    // empty top, 190px on home (`insets.top + 190`) and the short one on the
    // tabs of a title and a line (`TOP_SHORT`), then three placeholder cards,
    // each a short bold bar and two lines, the first card a third line.
    const SHAPES = {
        '/':         { top: 190, cards: 3 },
        '/month':    { top: 236, cards: 3 },
        '/months':   { top: 113, cards: 3 },
        '/projects': { top: 113, cards: 3 },
        '/settings': { top: 113, cards: 3 },
    };

    function bar(width, height) {
        return '<span class="sk sk-line" style="width:' + width + ';height:' + (height || 14) + 'px"></span>';
    }

    function build(shape) {
        const el = document.createElement('div');
        el.className = 'skeleton-screen';
        el.setAttribute('aria-hidden', 'true');
        const hero = document.createElement('div');
        hero.className = 'skeleton-hero page-hero';
        hero.style.minHeight = 'calc(' + shape.top + 'px + env(safe-area-inset-top, 0px))';
        el.appendChild(hero);
        const body = document.createElement('div');
        body.className = 'skeleton-body';
        for (let i = 0; i < shape.cards; i++) {
            const card = document.createElement('span');
            card.className = 'sk sk-card';
            card.innerHTML = bar('42%', 18) + bar('100%') + bar('86%') + (i === 0 ? bar('64%') : '');
            body.appendChild(card);
        }
        el.appendChild(body);
        return el;
    }

    // The cards alone, for a screen that waits for its data inside the page
    // (`core.js`): its hero is already there
    window.sfSkeletonBody = function (path) {
        const shape = SHAPES[path] || (path.indexOf('/projects/') === 0 ? SHAPES['/month'] : null);
        return shape ? build(shape).querySelector('.skeleton-body') : null;
    };

    function hide() {
        clearTimeout(timer);
        timer = null;
        if (overlay) { overlay.remove(); overlay = null; }
    }

    document.addEventListener('click', function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const a = e.target.closest && e.target.closest('a[href]');
        if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
        const url = new URL(a.href, location.href);
        if (url.origin !== location.origin) return;
        if (url.pathname === location.pathname && url.search === location.search) return;   // only an anchor on the same page
        const shape = SHAPES[url.pathname] || (url.pathname.indexOf('/projects/') === 0 ? SHAPES['/month'] : null);
        if (!shape) return;
        hide();
        timer = setTimeout(function () {
            // Other code cancelled the navigation after we got the tap: nothing to
            // wait for, and a skeleton shown here would never go away

            if (e.defaultPrevented) return;
            overlay = build(shape);
            document.body.appendChild(overlay);
            // The tapped tab in the bottom menu is already marked: "got it, on
            // the way there"

            if (a.closest('.bottom-nav')) {
                a.closest('.bottom-nav').querySelectorAll('.nav-item').forEach(function (n) {
                    n.classList.toggle('active', n === a);
                });
            }
        }, DELAY);
    });
    // Going back from the browser's cache: the page comes back as it was, with
    // the skeleton on top

    window.addEventListener('pageshow', hide);
    window.addEventListener('pagehide', function () { clearTimeout(timer); });
})();
