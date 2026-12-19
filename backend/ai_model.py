"""The OpenAI model the backend uses, in one place (Matan, 19.12.2026).

OpenAI retires gpt-4o-mini on January 14, 2027, and names gpt-6-luna as its
replacement. Both calls (receipt scanning in supabase_config.py, the card
import in card_import.py) take the model and its settings from here, so the
next change of model is one line.

gpt-6-luna is a reasoning model. On Chat Completions it accepts function tools
only with reasoning turned off, and it takes `max_completion_tokens` instead of
the old `max_tokens`. Both calls force a tool, so OPENAI_ARGS carries the
setting they need.
"""

OPENAI_MODEL = "gpt-6-luna"

# Passed to every chat.completions.create call together with the model.
OPENAI_ARGS = {"model": OPENAI_MODEL, "reasoning_effort": "none"}
