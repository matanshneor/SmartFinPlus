"""What an error report may not carry: passwords, tokens, receipts, request bodies.

Moved out of `app.py` as it was (22.12.2026), the first part of splitting that
file by subject. Nothing here touches Flask or the database.
"""

# Variable and field names that must never leave the server. Checked against
# the actual names in the code: password/current_password in the auth routes,
# access_token/refresh_token in the session, image_bytes/b64 in receipt scanning.
_SECRET_NAMES = (
    "password", "passwd", "secret", "token", "authorization", "apikey",
    "api_key", "image_bytes", "b64", "encrypted_password",
    # The app's session travels in `X-SF-Session`, and holds the tokens
    "session",
)


def _looks_secret(name: str) -> bool:
    return any(s in str(name).lower() for s in _SECRET_NAMES)


def _scrub_event(event, hint):
    """Scrubs the event before it leaves the server.

    The app handles financial data, and the receipt-scanning route carries a
    photo of a real receipt: none of that should reach an external service.

    The previous scrubbing touched only event["request"], and that wasn't
    enough: the SDK attaches to every frame in the stack trace the local
    variables that were in memory at that moment. In practice, any exception in
    the sign-in, signup, password-reset or account-deletion routes would send the
    password itself; an exception in inject_auth would send Supabase tokens; and
    an exception in receipt scanning would send the image.

    include_local_variables=False already turns that off in the SDK, and the
    scrubbing here is the second layer, exactly as the original comment meant,
    but in the places where the data really is: extra, breadcrumbs, contexts
    and query_string, none of which were touched before."""
    request_data = event.get("request") or {}
    request_data.pop("data", None)
    request_data.pop("cookies", None)
    # The query string carries ?code=<invite code> in /api/family/preview
    request_data.pop("query_string", None)
    headers = request_data.get("headers") or {}
    for sensitive in ("Cookie", "Authorization"):
        headers.pop(sensitive, None)

    # Local variables in every frame: the path that was wide open
    for value in (event.get("exception") or {}).get("values") or []:
        for frame in (value.get("stacktrace") or {}).get("frames") or []:
            frame.pop("vars", None)

    # extra / contexts: values the code sends explicitly, today or in the future
    for section in ("extra", "contexts"):
        holder = event.get(section)
        if isinstance(holder, dict):
            for key in list(holder):
                if _looks_secret(key):
                    holder[key] = "[scrubbed]"

    # breadcrumbs: the SDK records the requests and queries that preceded the error
    for crumb in event.get("breadcrumbs") or []:
        if not isinstance(crumb, dict):
            continue
        data = crumb.get("data")
        if isinstance(data, dict):
            for key in list(data):
                if _looks_secret(key):
                    data[key] = "[scrubbed]"

    return event
