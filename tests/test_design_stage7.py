"""Stage 7 of the design pass (11.11.2026): what was left."""
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

_ROOT = Path(__file__).resolve().parent.parent
_CSS = (_ROOT / "frontend/static/css/style.css").read_text(encoding="utf-8")


def test_chart_legends_use_round_dots_like_the_rest_of_the_app():
    js = (_ROOT / "frontend/static/js/months.js").read_text(encoding="utf-8")
    assert js.count("usePointStyle: true, pointStyle: 'circle'") == 2


def test_no_fade_above_the_dock_as_in_the_app():
    """11.11 faded the content before the bar. Since Ivory (15.12) the content
    runs on under the bar and beside the +, as in the app; the rule stays
    switched off and still takes no taps."""
    i = _CSS.index("body:has(> .bottom-nav)::after {")
    rule = _CSS[i:_CSS.index("}", i)]
    assert "content: none;" in rule
    assert "pointer-events: none" in rule


def test_the_page_is_the_top_colour_behind_the_clock_without_an_added_strip():
    """iOS 26 tints the status bar from the page colour (11.11, an experiment).
    Since Ivory (15.12) that colour is the top's first one, and only the first
    40px: the curve leaves the page's colour in its lower corners."""
    i = _CSS.index("body:has(> .page-hero) {")
    rule = _CSS[i:_CSS.index("}", i)]
    assert "background-color: var(--top-1)" in rule
    assert "background-position: 0 40px" in rule
    assert ".status-strip" not in _CSS          # the first try stays reverted


# ─── Stage 8: buttons, tags, chips ────────────────────────────────────

def test_buttons_come_in_three_heights():
    for name, value in (("btn-h-sm", "36px"), ("btn-h-md", "44px"), ("btn-h-lg", "54px")):
        assert f"--{name}: {value};" in _CSS
    i = _CSS.index("/* ─── Buttons: three heights")
    block = _CSS[i:i + 2500]
    # The general rule carries no weight, so a button that needs 44 keeps it
    assert ":where(.btn-sm) { min-height: var(--btn-h-sm); }" in block
    for sel in (".logout-btn", ".project-save-btn", ".project-save-cancel", ".delete-tx-btn"):
        assert sel in block
    assert ".hero-start-btn {\n    min-height: var(--btn-h-lg);" in block


def test_tags_come_in_one_size():
    i = _CSS.index("/* ─── Tags: one size")
    block = _CSS[i:_CSS.index("}", i)]
    for sel in (".owner-pill", ".project-tag", ".projected-tag", ".me-badge", ".manager-badge"):
        assert sel in block
    for decl in ("font-size: var(--text-2xs)", "font-weight: 600", "padding: 2px 8px", "var(--radius-pill)"):
        assert decl in block


def test_chips_come_in_one_size_and_selected_is_bold():
    """Selected was told apart almost only by hue; now also by weight"""
    sels = (".tx-type-chip", ".tx-cat-chip", ".tx-sort-chip", ".range-chip")
    i = _CSS.index(", ".join(sels) + " {")
    rule = _CSS[i:_CSS.index("}", i)]
    for decl in ("min-height: 36px", "font-size: var(--text-sm)", "padding: 0 14px"):
        assert decl in rule
    active = ", ".join(s + ".active" for s in sels) + " {"
    j = _CSS.index(active)
    assert "font-weight: 700" in _CSS[j:_CSS.index("}", j)]


def test_the_top_starts_where_the_app_starts_it():
    """11.11 moved the greeting 28px under the clock, clear of iOS 26's blur.
    Since Ivory (15.12) the top is the app's (`insets.top + 14`, 20 at the
    sides, and the 20px curve at its bottom)."""
    i = _CSS.index(".page-hero {")
    rule = _CSS[i:_CSS.index("}", i)]
    assert "padding: calc(14px + env(safe-area-inset-top, 0px)) 20px var(--top-curve);" in rule
    assert "--top-curve: 20px;" in rule


def test_home_has_no_letter_circle_and_search_sits_lower():
    """Matan, 11.11: the letter circle goes; search moves down a little"""
    tpl = (_ROOT / "frontend/templates/index.html").read_text(encoding="utf-8")
    assert "avatar-circle" not in tpl and "avatar-circle" not in _CSS
    assert 'id="searchOpen"' in tpl
    assert ".hero-top > .hero-actions { align-self: center; }" in _CSS


def test_no_dark_band_under_the_last_card_and_cream_once_the_header_is_gone():
    """Matan's iPhone, 11.11: brown under the last card, brown behind the clock"""
    i = _CSS.index("body:has(> .page-hero) {")
    assert "background-size: 100% calc(100% - 40px);" in _CSS[i:_CSS.index("}", i)]
    assert "html.past-hero body:has(> .page-hero) { background-color: var(--color-bg); }" in _CSS
    core = (_ROOT / "frontend/static/js/core.js").read_text(encoding="utf-8")
    assert "root.classList.toggle('past-hero', next)" in core


def test_the_menu_is_not_moved_during_the_rubber_band_pull():
    js = (_ROOT / "frontend/static/js/pwa.js").read_text(encoding="utf-8")
    settle = js[js.index("function settle()"):]
    assert settle.index("if (overscrolled()) { soon(); return; }") < settle.index("sfDockOffset(")


def test_text_sizes_come_from_one_scale():
    """Was ~35 different rem values; now ten steps (Matan approved the plan, 11.11).
    Only the fluid clamp()/min() sizes, the 1rem iOS-zoom literals and the big
    one-off numbers stay as they are."""
    import re
    sizes = set(re.findall(r"font-size:\s*([0-9.]+)rem;", _CSS))
    # The app's own sizes (Ivory, 15.12: the site exactly like the app), in
    # px there: 12 (the bar's names, 22.12; was 11), 15 (a sheet's ✕), 17 (the main button),
    # 18 (a card's title), 21 (a screen's title on the top), 28 (the month's
    # savings total), 42 (a balance large on the top)
    app = {"0.75", "0.9375", "1.0625", "1.125", "1.3125", "1.75", "2.625"}
    assert sizes <= {"1", "1.9", "2.1", "2.25", "2.4", "2.7", "4", "0.7", "0.62", "0.56"} | app, sizes
    steps = re.findall(r"--text-(\w+):\s+([0-9.]+)rem;", _CSS)
    assert len(steps) == 10
    assert [float(v) for _, v in steps] == sorted(float(v) for _, v in steps)


def test_floating_things_share_two_shadows():
    """Install bar and toast: one small shadow; confirm dialog and sign-in card: one big one"""
    for sel, token in ((".install-bar", "float"), (".toast", "float"),
                       (".confirm-card", "overlay"), (".auth-form-card", "overlay")):
        i = _CSS.index("\n" + sel + " {")
        assert f"box-shadow: var(--shadow-{token});" in _CSS[i:_CSS.index("}", i)], sel
