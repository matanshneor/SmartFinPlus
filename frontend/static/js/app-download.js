// /app: on an iPhone or iPad, straight on to the app in the App Store.
// Elsewhere the page stays, with its button and a link to the site.
// (iPadOS reports itself as a Mac, hence the touch check.)
(function () {
    var ua = navigator.userAgent || '';
    var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (!ios) return;
    var link = document.getElementById('app-store-link');
    if (link) location.replace(link.href);
})();
