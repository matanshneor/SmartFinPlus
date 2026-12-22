"""The review of 22.12.2026: a stuck scan, a shifted touch area, and personal
projects that are private in the database too."""
import re
from datetime import date
from pathlib import Path

import openai
import pytest

from backend import supabase_config as db

pytestmark = pytest.mark.unit

_ROOT = Path(__file__).resolve().parent.parent
_MIGRATION = (_ROOT / "backend/supabase/migrations"
              / "20261222194724_personal_projects_private_in_db.sql").read_text(encoding="utf-8")


class _Rpc:
    """A client whose functions answer a value or raise."""

    def __init__(self, answer, deleted=()):
        self.answer, self.deleted, self.called, self.eqs = answer, list(deleted), [], []

    def rpc(self, name, params=None):
        self.called.append((name, params))
        return self

    def table(self, _name):
        self.answer = self.deleted
        return self

    def delete(self):
        return self

    def eq(self, column, value):
        self.eqs.append((column, value))
        return self

    def execute(self):
        if isinstance(self.answer, Exception):
            raise self.answer
        return type("R", (), {"data": self.answer})()


_MISSING = Exception("{'code': 'PGRST202', 'message': 'Could not find the function'}")


def test_a_stuck_scan_lets_go_of_the_worker(monkeypatch):
    """Four workers; the library's default is ten minutes and two retries."""
    made = {}

    def _make(**kw):
        made.update(kw)
        raise RuntimeError("stop here")

    monkeypatch.setenv("OPENAI_API_KEY", "sk-not-real")
    monkeypatch.setattr(openai, "OpenAI", _make)
    data, error = db.scan_receipt(b"\xff\xd8x", "image/jpeg", [])
    assert data is None and error
    assert made["timeout"] <= 30 and made["max_retries"] == 0


def test_the_top_buttons_touch_area_is_centred():
    """A second rule with `left: 50%` met `inset: -4px`; right to left, `right`
    won and the area sat 22px to the side, a pixel past the screen's edge."""
    css = (_ROOT / "frontend/static/css/style.css").read_text(encoding="utf-8")
    assert len(re.findall(r"\.stats-nav-btn::before", css)) == 1


def test_a_family_reset_goes_through_the_function(monkeypatch):
    fake = _Rpc(12)
    monkeypatch.setattr(db, "get_client", lambda: fake)
    assert db.reset_transactions("fam") == (12, None)
    assert fake.called == [("reset_family_transactions", {"p_family_id": "fam"})]


def test_a_reset_before_the_migration_deletes_as_before(monkeypatch):
    fake = _Rpc(_MISSING, deleted=[{"id": 1}, {"id": 2}])
    monkeypatch.setattr(db, "get_client", lambda: fake)
    assert db.reset_transactions("fam") == (2, None)
    assert fake.eqs == [("family_id", "fam")]


def test_a_refused_reset_never_falls_back(monkeypatch):
    fake = _Rpc(Exception("only the family manager can reset it"), deleted=[{"id": 1}])
    monkeypatch.setattr(db, "get_client", lambda: fake)
    deleted, err = db.reset_transactions("fam")
    assert deleted is False and "manager" in err and fake.eqs == []


def test_resetting_only_mine_does_not_call_the_family_function(monkeypatch):
    fake = _Rpc(None, deleted=[{"id": 1}])
    monkeypatch.setattr(db, "get_client", lambda: fake)
    assert db.reset_transactions("fam", only_user_id="me") == (1, None)
    assert fake.called == []


@pytest.mark.parametrize("answer,due", [(True, "2026-12-22"), (False, None),
                                        (_MISSING, None), (Exception("timeout"), "2026-12-22")],
                         ids=["hidden", "none", "not-migrated", "unknown"])
def test_a_hidden_series_keeps_the_daily_check_on(monkeypatch, answer, due):
    saved = {}
    monkeypatch.setattr(db, "get_client", lambda: _Rpc(answer))
    monkeypatch.setattr(db, "update_family_settings", lambda fam, patch: saved.update(patch))
    today = date(2026, 12, 22)
    db._remember_next_due("fam", [], today)
    assert saved["recurring_next"]["due"] == due
    assert db.recurring_can_wait(saved["recurring_next"], today) is (due is None)


def test_the_rule_only_hides_and_the_functions_are_closed():
    policies = re.findall(r"create policy \w+ on public\.(\w+)\s+as restrictive for all", _MIGRATION)
    assert sorted(policies) == ["project_categories", "projects", "transactions"]
    assert _MIGRATION.count("create policy") == 3
    for name in ("has_hidden_recurring", "reset_family_transactions"):
        assert f"revoke all on function public.{name}(uuid) from public, anon;" in _MIGRATION


# ─── The phone isn't required (22.12) ───────────────────────────────────────

def _sign_up_with(monkeypatch, phone):
    from backend import app as app_module
    sent = []
    monkeypatch.setattr(db, "sign_up", lambda *a, **k: (sent.append(a), (None, "stop here"))[1])
    with app_module.app.test_request_context():
        error, _, _ = app_module._sign_up("א", "ב", "a@example.com", phone, "abcd1234", "")
    return sent, error


def test_signing_up_without_a_phone_stores_nothing(monkeypatch):
    """`None` and not "": the phone is unique, so a second "" would be refused."""
    sent, _ = _sign_up_with(monkeypatch, "  ")
    assert sent and sent[0][3] is None


def test_a_phone_that_was_typed_is_still_checked(monkeypatch):
    sent, error = _sign_up_with(monkeypatch, "123")
    assert not sent and "אינו תקין" in error
    sent, _ = _sign_up_with(monkeypatch, "+972-50-123-4567")
    assert sent[0][3] == "0501234567"


def test_the_short_screen_after_google_is_not_asked_forever():
    from datetime import timedelta
    from backend import app as app_module, clock
    now = clock.now_utc()
    named = {"name": "אור שניאור", "phone": None}
    assert app_module._needs_profile({**named, "created_at": now.isoformat()})
    assert not app_module._needs_profile({**named, "created_at": (now - timedelta(days=2)).isoformat()})
    assert not app_module._needs_profile(named)
    assert app_module._needs_profile({"name": app_module._DEFAULT_NAME, "phone": "0501234567"})
