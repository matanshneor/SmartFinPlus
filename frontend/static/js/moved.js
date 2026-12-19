// The first address's screen (`moved.html`): records that a signed-in user
// still comes in here (Matan, 20.12), as core.js does on the site's pages. The
// server sees which address was asked. Someone not signed in is a 401 and
// isn't recorded.
(function () {
    function logOpen() {
        fetch('/api/app-open', {
            method: 'POST', credentials: 'same-origin', keepalive: true,
            headers: { 'Accept': 'application/json' },
        }).catch(function () { /* statistics only */ });
    }
    logOpen();
    document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') logOpen();
    });
})();
