"""The edit and delete panels behind a transaction row stay hidden until swiped.

A row under a category is at least 44px tall (the touch-target rule, 22.11),
and its content is 35px. When a finger first touches a row its content is
wrapped in `.swipe-content`, in front of two panels that fill the row. The
wrapper kept the content's own height, so 9px of gold and red showed under
every row that had been touched (Matan, 28.11, on an iPhone).
"""
import re
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

_CSS = (Path(__file__).resolve().parent.parent / "frontend/static/css/style.css").read_text(encoding="utf-8")


def _rule(selector: str) -> str:
    # The rule whose selector starts a line: not a page's own narrower one, such
    # as `.home-recent .cat-tx-row.swipe-ready > .swipe-content` (16.12)
    return re.search(r"(?m)^" + re.escape(selector) + r"\s*\{(.*?)\}", _CSS, re.S).group(1)


def test_the_row_is_taller_than_its_content_which_is_why_this_matters():
    assert ".cat-tx-row, .week-detail-list li.week-tx, .legend-item { min-height: 44px; }" in _CSS


def test_the_content_is_stretched_over_the_whole_row():
    row = re.sub(r"/\*.*?\*/", "", _rule(".cat-tx-row.swipe-ready"), flags=re.S)
    assert "display: flex" in row and "align-items: stretch" in row
    assert "display: block" not in row, "as a block the content keeps its own height"
    assert "overflow: hidden" in row and "position: relative" in row


def test_the_panels_fill_the_row_and_wait_outside_it():
    """Since 16.12 (the site like the app, `ui/SwipeRow.tsx`) the buttons wait
    past the row's left edge and come in with it, so no background has to
    cover them: the row clips them (`overflow: hidden`, above)."""
    panels, content = _rule(".swipe-actions"), _rule(".swipe-content")
    assert "top: 0" in panels and "bottom: 0" in panels and "left: 0" in panels and "z-index: 1" in panels
    assert "width: 148px" in panels and "transform: translateX(-148px)" in panels
    assert "z-index: 2" in content
    tx = (Path(__file__).resolve().parent.parent / "frontend/static/js/transactions.js").read_text(encoding="utf-8")
    assert "actions.style.transform = x ? 'translateX(' + (x - OPEN_X) + 'px)' : '';" in tx


def test_the_buttons_are_the_apps():
    """"מחיקה" in the expense red at the edge, "עריכה" in the save gold beside
    it: 74 and 66 wide, 5px short of the row's top and bottom, corners of 12 on
    the outside, 14px semibold, no icons."""
    assert "padding-block: 5px" in _rule(".swipe-actions")
    delete, edit = _rule(".swipe-action-delete"), _rule(".swipe-action-edit")
    assert "width: 74px" in delete and "background: var(--color-expense)" in delete
    assert "border-radius: 12px 0 0 12px" in delete
    assert "width: 66px" in edit and "background: var(--color-button)" in edit
    assert "border-radius: 0 12px 12px 0" in edit
    assert "font-size: var(--text-md)" in _rule(".swipe-action") and "font-weight: 600" in _rule(".swipe-action")


def test_nothing_is_rounded_so_no_corner_of_a_panel_shows():
    """Rounded corners over the panels left a thin red and gold arc at each
    corner of a touched row: the blended edge of the clip."""
    row = re.sub(r"/\*.*?\*/", "", _rule(".cat-tx-row.swipe-ready"), flags=re.S)
    content = re.sub(r"/\*.*?\*/", "", _rule(".cat-tx-row.swipe-ready > .swipe-content"), flags=re.S)
    assert "border-radius: 0" in row and "border-radius: 0" in content
