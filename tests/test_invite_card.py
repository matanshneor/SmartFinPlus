"""The invite card on home (Matan, 16.12).

Whoever is alone in the family sees, from the first visit, a card that invites
someone ("מנהלים תקציב ביחד?", "הזמנת בן משפחה", "לא עכשיו"). Closed, it
folds to one line ("מנהלים תקציב ביחד? הוספת בן משפחה") that opens it again.
Someone joining removes both: the server sends no `invite`. The code comes with
the home page's one call (the family row): a valid code costs no extra trip.
"""
from pathlib import Path

import pytest

from backend import app as app_module
from backend import supabase_config as db
from backend.app import app

from test_home_page_rpc import _FAM, _ME, _home_payload

pytestmark = pytest.mark.unit

_ROOT = Path(__file__).resolve().parent.parent
_PAGE = (_ROOT / "frontend/templates/index_view.html").read_text(encoding="utf-8")
_JS = (_ROOT / "frontend/static/js/home.js").read_text(encoding="utf-8")
_FAMILY = {"id": _FAM, "name": "משפחת שניאור", "invite_code": "K4F2QX",
           "invite_code_expires_at": "2099-01-01T00:00:00+00:00"}


@pytest.fixture
def invite(monkeypatch):
    app.config["TESTING"] = True
    monkeypatch.setattr(db, "set_auth_token", lambda t: None)
    monkeypatch.setattr(db, "materialize_recurring", lambda fid: (0, True))
    monkeypatch.setattr(app_module, "family_settings", lambda: dict(db.DEFAULT_FAMILY_SETTINGS))

    def render(family=_FAMILY, members=None, renew=None, entered=False):
        monkeypatch.setattr(db, "has_entered_transactions", lambda fam, n: entered)
        over = {"family": dict(family)}
        if members is not None:
            over["members"] = members
        monkeypatch.setattr(db, "fetch_home_page", lambda *a, **k: _home_payload(**over))

        def no_trip(*a, **k):
            raise AssertionError("an extra trip for the invite")
        monkeypatch.setattr(db, "renew_expired_invite_code", renew or no_trip)
        monkeypatch.setattr(db, "_fetch_family", no_trip)
        with app.test_client() as c:
            with c.session_transaction() as sess:
                sess["user_id"] = _ME
                sess["family_id"] = _FAM
            res = c.get("/api/screens/home")
            assert res.status_code == 200
            return res.get_json()["invite"]
    return render


def test_alone_in_the_family_home_gets_the_invite_with_the_code(invite):
    card = invite()
    assert card["code"] == "K4F2QX"
    assert card["family_name"] == "משפחת שניאור"
    assert card["key"] == f"invite|{_FAM}"
    assert card["initial"] and card["color"].startswith("#")
    assert card["expiry"].startswith("בתוקף עוד")
    # The quick WhatsApp message: short, the code on its own line, no link
    assert card["message"].endswith("\nK4F2QX")
    assert "http" not in card["message"] and "SmartFin+" in card["message"]


def test_after_ten_transactions_the_card_is_offered_once_more(invite):
    """A new key: a card closed before doesn't count, and closing this one does."""
    first, again = invite(), invite(entered=True)
    assert first["title"] is None and first["text"] is None
    assert again["key"] == f"invite10|{_FAM}" != first["key"]
    assert again["title"].startswith("כבר רשמתם 10 עסקאות") and "בן או בת הזוג" in again["text"]
    assert "invite.title" in _JS and "invite.text" in _JS


def test_only_what_was_typed_counts_and_a_failure_is_no(monkeypatch):
    import _fake_db
    rows = [{"id": str(i), "family_id": _FAM, "recurring_parent_id": None} for i in range(10)]
    monkeypatch.setattr(db, "get_client", lambda: _fake_db.FakeSupabase(transactions=rows))
    assert db.has_entered_transactions(_FAM, 10) is True
    rows[0]["recurring_parent_id"] = "t"
    monkeypatch.setattr(db, "get_client", lambda: _fake_db.FakeSupabase(transactions=rows))
    assert db.has_entered_transactions(_FAM, 10) is False
    monkeypatch.setattr(db, "get_client", lambda: None)
    assert db.has_entered_transactions(_FAM, 10) is False


def test_not_once_someone_has_joined(invite):
    assert invite(members=[{"id": _ME, "name": "מתן"}, {"id": "x", "name": "אור"}]) is None


def test_a_family_without_a_code_gets_no_card_and_no_trip(invite):
    assert invite(family={"id": _FAM, "name": "שניאור"}) is None


def test_an_expired_code_is_renewed_once(invite, monkeypatch):
    fresh = dict(_FAMILY, invite_code="NEW123")
    monkeypatch.setattr(db, "get_family", lambda *a, **k: fresh)
    card = invite(family=dict(_FAMILY, invite_code_expires_at="2000-01-01T00:00:00+00:00"),
                  renew=lambda *a, **k: ("NEW123", None))
    assert card["code"] == "NEW123"


def test_the_page_draws_the_card_and_folds_it_to_a_line():
    assert 'id="homeInvite"' in _PAGE
    assert 'id="tplInviteCard"' in _PAGE and 'id="tplInviteLine"' in _PAGE
    for words in ("מנהלים תקציב ביחד?", ">הזמנת בן משפחה</button>", ">לא עכשיו</button>",
                  "מנהלים תקציב ביחד?", "הוספת בן משפחה"):
        assert words in _PAGE, words
    assert "drawInvite(view.invite);" in _JS
    # closed: remembered on this device; the line opens the card again
    assert "foldInvite(invite.key)" in _JS
    assert "inviteOpen = true" in _JS
    # "הזמנת בן משפחה" opens the sheet; sent or copied, the card folds
    assert "openInviteSheet(invite, close)" in _JS


def test_the_card_says_the_shared_budget_on_the_site_and_in_the_app():
    """The card's sentence (Matan, 16.12), the same words in both."""
    sentence = "הזמינו את בני המשפחה, ותוכלו לעקוב אחרי התקציב המשותף שלכם ולנהל אותו יחד."
    root = Path(__file__).resolve().parent.parent
    assert sentence in (root / "frontend/templates/index_view.html").read_text(encoding="utf-8")
    assert f"text: '{sentence}'" in (root / "mobile/src/lib/home.ts").read_text(encoding="utf-8")


def test_the_card_shows_two_people_rather_than_faces():
    """One icon, two people in a soft gold circle (Matan, 16.12), in place of
    my initial and a dashed "+": the same on the site and in the app."""
    root = Path(__file__).resolve().parent.parent
    page = (root / "frontend/templates/index_view.html").read_text(encoding="utf-8")
    tpl = page[page.index('<template id="tplInviteCard">'):]
    tpl = tpl[:tpl.index("</template>")]
    assert '<span class="invite-card-icon" aria-hidden="true">' in tpl
    assert "invite-card-faces" not in tpl and 'data-slot="initial"' not in tpl
    assert "me.textContent = invite.initial" not in (root / "frontend/static/js/home.js").read_text(encoding="utf-8")
    assert '<Circle cx="9" cy="7" r="4" />' in (root / "mobile/src/home/cards.tsx").read_text(encoding="utf-8")


def test_the_close_is_in_the_right_corner_on_both():
    """✕ on the right (Matan, 16.12): the line's start in Hebrew, on the site
    and in the app (whose screens are right-to-left, `direction: 'rtl'`)."""
    root = Path(__file__).resolve().parent.parent
    css = (root / "frontend/static/css/style.css").read_text(encoding="utf-8")
    rule = css[css.index(".invite-card-close {"):]
    assert "inset-inline-start: 6px" in rule[:rule.index("}")]
    assert "position: 'absolute', top: 10, start: 10" in (root / "mobile/src/home/cards.tsx").read_text(encoding="utf-8")
