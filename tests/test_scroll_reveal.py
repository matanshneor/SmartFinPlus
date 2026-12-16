"""No entrance on scroll (16.12: the site like the app, which has none).

Until then a card below the screen came in when it was scrolled to, tied to the
scroll position (Matan, 11.10: "what comes in should start coming in slowly
with the scroll"). The app shows what is below the screen as it is, so the site
does too: only what is on screen at load still enters (the stagger), and a card
below the fold is never left faded.
"""
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

_ROOT = Path(__file__).resolve().parent.parent
_CSS = (_ROOT / "frontend/static/css/style.css").read_text(encoding="utf-8")
_MOTION = (_ROOT / "frontend/static/js/motion.js").read_text(encoding="utf-8")


def test_nothing_enters_with_the_scroll():
    assert "animation-timeline: view(" not in _CSS
    assert "@keyframes reveal-in" not in _CSS
    assert ".reveal-scroll" not in _CSS and ".reveal-fallback" not in _CSS
    assert "setupReveal" not in _MOTION and "reveal-scroll" not in _MOTION and "reveal-fallback" not in _MOTION
    assert "new IntersectionObserver(" not in _MOTION


def test_only_what_is_on_screen_at_load_enters():
    """A card below the fold takes no part in the stagger, so it is never
    waiting at `opacity: 0` for a scroll."""
    assert "const below = all.filter(belowTheFold);" in _MOTION
    assert "return below.indexOf(el) === -1" in _MOTION


def test_reduced_motion_still_has_no_entrance():
    block = _MOTION[_MOTION.index("function runStagger"):]
    assert "if (reduceMotion) return;" in block[:200]


def test_new_content_after_a_soft_swap_is_simply_there():
    hook = _MOTION[_MOTION.index("window.addEventListener('sf:refreshed'"):]
    assert "runBars();" in hook[:hook.index("});")]
