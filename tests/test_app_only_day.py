"""Until APP_ONLY_UNTIL the site's pages send people to the app (Matan, 20.12);
the phone app, files and the legal pages are answered as always, and it ends
by itself."""
import os
import subprocess
import time

import pytest

from tests.test_new_name_and_address import _CADDY_BIN, _CADDYFILE, _ask, _free_port


@pytest.fixture
def site(tmp_path):
    if not _CADDY_BIN:
        pytest.skip("caddy isn't installed")
    (tmp_path / "pages").mkdir()
    for page in ("terms", "landing", "app-only"):
        (tmp_path / "pages" / f"{page}.html").write_text(page, encoding="utf-8")
    (tmp_path / "headers.caddy").write_text("", encoding="utf-8")
    started = []

    def start(until):
        port = _free_port()
        env = {"PATH": os.environ.get("PATH", ""), "HOME": str(tmp_path), "PORT": str(port),
               "SITE_ROOT": str(tmp_path), "BACKEND_URL": "http://127.0.0.1:9"}
        if until is not None:
            env["APP_ONLY_UNTIL"] = str(until)
        started.append(subprocess.Popen([_CADDY_BIN, "run", "--config", str(_CADDYFILE), "--adapter", "caddyfile"],
                                        env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        for _ in range(100):
            try:
                if _ask(port, "/frontend_health", "localhost")[0] == 200:
                    return port
            except OSError:
                time.sleep(0.1)
        pytest.fail("Caddy did not start")

    yield start
    for proc in started:
        proc.kill()


# The backend isn't running here: 502 means "passed on to it"
def test_until_then_only_the_sites_own_pages_change(site):
    port = site(int(time.time()) + 3600)
    for path in ("/", "/login", "/signup?invite=A", "/month", "/projects/a", "/settings"):
        assert _ask(port, path, "smartfinplus.com")[0] == 503, path
    for path in ("/api/frame", "/join/A", "/internal/x"):
        assert _ask(port, path, "smartfinplus.com")[0] == 502, path
    assert _ask(port, "/api/app-open", "smartfinplus.com", method="POST")[0] == 502
    assert _ask(port, "/terms", "smartfinplus.com")[0] == 200


@pytest.mark.parametrize("until", [None, 1])
def test_not_set_or_past_the_site_is_the_site(site, until):
    port = site(until)
    for path in ("/", "/login", "/month"):
        assert _ask(port, path, "smartfinplus.com")[0] == 502, path
