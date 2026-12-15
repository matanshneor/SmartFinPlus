"""The bottom navigation bar. Was a translucent material with blur (Matan, 7.10,
Apple-style design, item 5); since Ivory (15.12) it is the app's solid bar.

At 0.97 without blur the content behind flashed sharply between the labels
("+₪14,500" behind "בית"). Whoever asked their phone for less transparency or
high contrast gets an opaque bar.
In the browser: checked with `Emulation.setEmulatedMedia`
(`prefers-reduced-transparency`, `prefers-contrast`) that the computed
`backdrop-filter` drops to `none` and the background is opaque.
"""
import re
from pathlib import Path

import pytest

pytestmark = pytest.mark.unit

_CSS = (Path(__file__).resolve().parent.parent / "frontend/static/css/style.css").read_text(encoding="utf-8")


def _block(selector, start=0):
    i = _CSS.index(selector + " {", start)
    return _CSS[i:_CSS.index("}", i)]


# Since Ivory (Matan, 15.12: the site exactly like the app) the bar is the
# app's (`(tabs)/_layout.tsx`): a solid capsule with a thin warm line, no
# blur. The glass above is gone with it; the solid twin is now the bar itself.

def test_the_dock_is_solid_like_the_app():
    nav = _block(".bottom-nav")
    assert "background: var(--dock-bg);" in nav
    assert "border: 1px solid var(--dock-border);" in nav
    assert "backdrop-filter" not in nav


@pytest.mark.parametrize("theme,dock,line", [
    (":root {", "#FFFDF8", "rgba(120, 95, 30, 0.12)"),
    (':root[data-theme="dark"] {', "#211B12", "rgba(244, 239, 228, 0.10)"),
])
def test_the_dock_has_the_app_colours(theme, dock, line):
    i = _CSS.index(theme)
    block = _CSS[i:_CSS.index("}", i)]
    assert re.search(rf"--dock-bg:\s+{dock};", block)
    assert re.search(rf"--dock-bg-solid:\s+{dock};", block)
    assert f"--dock-border:         {line};" in block
