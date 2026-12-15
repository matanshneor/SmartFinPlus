""""Income: where it came from" (Matan, 15.12).

Two rows, "salary" and "other income", each split by whoever it is recorded
under, and a donut with a slice per family member. Before, it was a row per
salary per person and one grey row for everything else, so other income was
the only income with no owner on the chart.
"""
import pytest

from backend import supabase_config as db
from tests._screens import screen_source

pytestmark = pytest.mark.unit


def _tx(amount, category, user_id=None, user_name=None, type_="income"):
    return {"id": f"t{amount}", "type": type_, "amount": amount, "category_name": category,
            "category_icon": "💼" if "משכורת" in category else "➕",
            "user_id": user_id, "user_name": user_name or ("משותפת" if not user_id else None)}


def _owners(src):
    return [(o["name"], o["total"]) for o in src["owners"]]


def test_salary_and_other_income_each_split_by_owner():
    sources = db.income_sources([
        _tx(12400, "משכורת", "u1", "מתן"),
        _tx(3741, "משכורת", "u2", "אור"),
        _tx(700, "הכנסה נוספת", "u2", "אור"),
        _tx(500, "החזרים"),
        _tx(90, "סופר", type_="expense"),
    ])

    assert [(s["label"], s["total"]) for s in sources] == [("משכורת", 16141), ("הכנסות נוספות", 1200)]
    assert _owners(sources[0]) == [("מתן", 12400), ("אור", 3741)]
    # Other income is split too: that is the change
    assert _owners(sources[1]) == [("אור", 700), ("משותפת", 500)]
    assert len(sources[1]["transactions"]) == 2


def test_two_payments_of_the_same_person_are_one_owner():
    sources = db.income_sources([_tx(6000, "משכורת", "u1", "מתן"), _tx(6400.5, "משכורת", "u1", "מתן")])

    assert _owners(sources[0]) == [("מתן", 12400.5)]


def test_income_nobody_is_attached_to_is_shared_and_comes_last():
    sources = db.income_sources([_tx(9000, "בונוס"), _tx(100, "מתנה", "u1", "אור")])

    assert _owners(sources[0]) == [("אור", 100), ("משותפת", 9000)]


def test_salary_first_then_other_income_and_an_empty_kind_is_left_out():
    sources = db.income_sources([_tx(300, "מתנות"), _tx(3000, "משכורת", "u2", "אור")])
    assert [s["label"] for s in sources] == ["משכורת", "הכנסות נוספות"]

    assert [s["label"] for s in db.income_sources([_tx(300, "מתנות")])] == ["הכנסות נוספות"]


def test_no_income_no_rows():
    assert db.income_sources([_tx(50, "סופר", type_="expense")]) == []


def test_the_donut_is_the_income_per_family_member():
    sources = db.income_sources([
        _tx(7888, "משכורת", "u2", "אור"), _tx(4931, "משכורת", "u1", "מתן"),
        _tx(9000, "פרילנס", "u2", "אור"), _tx(4334, "מתנה", "u1", "מתן"), _tx(1000, "שכירות"),
    ])

    assert [(p["name"], p["total"]) for p in db.income_by_owner(sources)] == [
        ("אור", 16888), ("מתן", 9265), ("משותפת", 1000)]


def _section(sec_id):
    """The card in the month page (`month_view.html`), as `month-view.js` copies it."""
    from tests._screens import screen_page
    html = screen_page("month")
    section = html[html.index(f'id="{sec_id}"'):]
    return section[:section.index("</section>")]


def test_the_income_card_is_a_doughnut_like_expenses():
    """Matan (15.12): the heading "income" only, a donut with a slice per family
    member and their names under it, and a row per kind of income with a thin
    bar split by owner, without a dot. In the browser: tests/browser/income_sources.py."""
    from tests._screens import screen_js, screen_server
    section = _section("income-breakdown")
    assert '<h2 class="chart-title">הכנסות</h2>' in section
    assert 'id="incomeChart"' in section and "נכנס החודש" in section
    assert '<ul class="donut-people"></ul>' in section
    server = screen_server("month")
    assert '"people": [{"name": p["name"], "color": p["color"], "pct": j(p["pct"])} for p in people]' in server
    assert '"split": [{"name": o["name"], "color": o["color"]' in server
    js = screen_js("month")
    assert "legend({ noDot: true, icon: src.icon, name: src.name, pct: src.pct + '%'" in js
    assert "first('tplIncomeSplit')" in js


def test_the_savings_card_is_a_doughnut_with_its_share_of_income():
    """Matan (30.9): "savings" only, a donut, "X% of this month's income", and a
    percentage for each goal. In the browser: tests/browser/savings_section.py."""
    from tests._screens import screen_js, screen_server
    section = _section("savings-breakdown")
    assert '<h2 class="chart-title">חיסכון</h2>' in section
    # No donut (Matan, 30.9): "there's no comparison involved here"
    assert "<canvas" not in section and "סה״כ חיסכון החודש" in section
    assert "% מההכנסות החודש" in screen_server("month") and '"pct": j(c["share"])' in screen_server("month")
    assert "pct: c.pct + '%'" in screen_js("month")
