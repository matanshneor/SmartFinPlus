/* An eye for showing the password (Matan, 12.10).
 *
 * Every password field gets an eye button on the side: a tap toggles between
 * dots and text. On a phone it is easy to mistype a letter and impossible to
 * see where. `autocomplete` doesn't change: the iPhone's password manager keeps
 * working. Each field separately: showing one doesn't show the other. */
(function () {
    'use strict';
    // The app's eye (`Secret` in `login.tsx`, 16.12): stroke 1.9, and the
    // same eye with a line through it while the password shows
    const SVG = 'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" '
              + 'stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
    const SHAPE = '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>';
    const EYE = '<svg ' + SVG + '>' + SHAPE + '</svg>';
    const EYE_OFF = '<svg ' + SVG + '>' + SHAPE + '<line x1="4" y1="4" x2="20" y2="20"/></svg>';

    document.querySelectorAll('input[type="password"]').forEach(function (input) {
        if (input.closest('.pw-wrap')) return;
        const wrap = document.createElement('span');
        wrap.className = 'pw-wrap';
        input.parentNode.insertBefore(wrap, input);
        wrap.appendChild(input);
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pw-eye';
        btn.innerHTML = EYE;
        btn.setAttribute('aria-label', 'הצגת הסיסמה');
        btn.setAttribute('aria-pressed', 'false');
        wrap.appendChild(btn);
        btn.addEventListener('click', function () {
            const show = input.type === 'password';
            input.type = show ? 'text' : 'password';
            btn.innerHTML = show ? EYE_OFF : EYE;
            btn.setAttribute('aria-label', show ? 'הסתרת הסיסמה' : 'הצגת הסיסמה');
            btn.setAttribute('aria-pressed', show ? 'true' : 'false');
        });
    });
})();
