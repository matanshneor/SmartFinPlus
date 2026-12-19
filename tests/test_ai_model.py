"""The OpenAI model and its settings (Matan, 19.12.2026).

OpenAI retires gpt-4o-mini on January 14, 2027. Both calls moved to gpt-6-luna,
which on Chat Completions rejects a forced tool unless reasoning is off, and
takes `max_completion_tokens` instead of `max_tokens`. Nothing here reaches
OpenAI: a fake client records what each call would have sent.
"""
import json
import types

import openai
import pytest

from backend import ai_model
from backend import card_import as ci
from backend import supabase_config as db

pytestmark = pytest.mark.unit


class _FakeClient:
    def __init__(self, arguments, **_):
        self.sent = []
        call = types.SimpleNamespace(function=types.SimpleNamespace(arguments=json.dumps(arguments)))
        reply = types.SimpleNamespace(choices=[types.SimpleNamespace(
            message=types.SimpleNamespace(tool_calls=[call]))])
        self.chat = types.SimpleNamespace(completions=types.SimpleNamespace(
            create=lambda **kw: (self.sent.append(kw), reply)[1]))


def _assert_current_model(kw):
    assert kw["model"] == ai_model.OPENAI_MODEL == "gpt-6-luna"
    assert kw["reasoning_effort"] == "none"
    assert "max_tokens" not in kw
    assert kw["max_completion_tokens"] > 0


def test_card_import_calls_use_the_current_model(monkeypatch):
    fake = _FakeClient({"items": [{"merchant": "שופרסל", "category": "סופר ומזון"}]})
    monkeypatch.setattr(ci, "_openai", lambda: fake)
    assert ci.ai_categorize(["שופרסל"], ["סופר ומזון"]) == {"שופרסל": "סופר ומזון"}
    _assert_current_model(fake.sent[0])


def test_receipt_scan_uses_the_current_model(monkeypatch):
    clients = []

    def _make(**kw):
        clients.append(_FakeClient({"amount": 42.5, "merchant": "קפה", "date": "2026-12-19"}))
        return clients[-1]

    monkeypatch.setenv("OPENAI_API_KEY", "sk-not-real")
    monkeypatch.setattr(openai, "OpenAI", _make)
    data, error = db.scan_receipt(b"\xff\xd8not-really-a-jpeg", "image/jpeg", [])
    assert error is None and data["amount"] == 42.5
    _assert_current_model(clients[0].sent[0])


def test_no_retired_model_left_in_the_backend():
    import pathlib
    backend = pathlib.Path(ci.__file__).parent
    for path in backend.glob("*.py"):
        if path.name == "ai_model.py":      # its docstring explains the move away
            continue
        text = path.read_text(encoding="utf-8")
        for retired in ("gpt-4o", "gpt-4.1", "gpt-3.5"):
            assert retired not in text, f"{path.name} still names {retired}"
