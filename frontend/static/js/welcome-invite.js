/* "How to add a family member" (Matan, 16.12): the sheet that opens from the
 * invite card on home (`home.js` fills it: code, how long it holds, the short
 * message). "העתקת הקוד" copies the six characters only; "שליחה מהירה
 * בוואטסאפ" opens WhatsApp with a short message and no link. Either one is
 * the invite gone out: the sheet closes and `onDone` folds the card. ✕, a tap
 * outside or Escape only close it.
 *
 * (Before 16.12 this sheet opened by itself on the first visit after the
 * onboarding wizard; the card on home took that over.) */
window.sfWelcomeInvite = function (sheet, onDone) {

    if (window.history.replaceState && window.location.search.indexOf('welcome=') !== -1) {
        const url = new URL(window.location.href);
        url.searchParams.delete('welcome');
        window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    }

    function onKey(e) { if (e.key === 'Escape') close(); }
    const close = function () {
        sheet.hidden = true;
        document.removeEventListener('keydown', onKey);
        setTimeout(function () { sheet.remove(); }, 400);
    };
    const done = function () {
        close();
        if (onDone) onDone();
    };
    sheet.querySelector('#welcomeCloseBtn').addEventListener('click', close);
    sheet.addEventListener('click', function (e) { if (e.target === sheet) close(); });
    document.addEventListener('keydown', onKey);

    const copyBtn = sheet.querySelector('#welcomeCopyBtn');
    const codeEl = sheet.querySelector('#welcomeCode');
    copyBtn.addEventListener('click', function () {
        window.copyToClipboard(sheet.dataset.code, codeEl).then(function (copied) {
            if (!copied) return;              // a message was already shown, and the code is selected
            copyBtn.lastElementChild.textContent = '✓ הקוד הועתק';
            setTimeout(done, 900);
        });
    });

    const wa = sheet.querySelector('#welcomeWhatsApp');
    wa.href = 'https://wa.me/?text=' + encodeURIComponent(sheet.dataset.message || '');
    wa.addEventListener('click', function () { setTimeout(done, 300); });

    // Focus into the sheet: it opens over the page
    requestAnimationFrame(function () { copyBtn.focus({ preventScroll: true }); });
};
