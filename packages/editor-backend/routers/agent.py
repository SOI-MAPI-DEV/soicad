"""Claude proxy for the in-editor AI drawer.

The browser never holds the key — it posts the user's message plus a compact
drawing context here, and this route calls Claude through the MAPI LLM gateway
(an Anthropic-compatible endpoint; every model passes through one key). Answers
are in Hebrew, grounded in the context.

Configuration (env vars, injected on Cloud Run from Secret Manager):
  ANTHROPIC_BASE_URL  — the gateway, e.g. https://workspaces.mapi.gov.il
  ANTHROPIC_API_KEY   — the gateway key
Model ids are the clean Anthropic/Vertex form (e.g. "claude-opus-5-5"), not the
Bedrock "global.anthropic.*" form. Default is the newest Opus.
"""

from __future__ import annotations

import os
from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

router = APIRouter()

# The backend does not restrict which models exist — the MAPI gateway is the
# source of truth and rejects an unknown id. The frontend (backoffice) sends the
# chosen model id and we pass it through. Default to the newest Opus when the
# request omits a model; override per environment with SOICAD_DEFAULT_MODEL.
DEFAULT_MODEL = os.environ.get("SOICAD_DEFAULT_MODEL", "claude-opus-5-5")

SYSTEM_PROMPT = (
    "אתה עוזר AI בתוך עורך CAD קדסטרלי של מרכז המיפוי לישראל (SOICAD). "
    "ענה תמיד בעברית, בקצרה ולעניין. השתמש בהקשר השרטוט שסופק כדי לענות על "
    "שאלות על גושים, חלקות, נקודות גבול, חזיתות ושכבות. אם מידע חסר בהקשר, אמור "
    "זאת בפירוש ואל תמציא נתונים. כשמתאים, הפנה לסעיפי מפרט המיפוי הלאומי ותקן חני\"ת."
)


class AgentRequest(BaseModel):
    message: str
    model: str = DEFAULT_MODEL
    context: dict[str, Any] = {}


class AgentResponse(BaseModel):
    reply: str
    model: str


def _format_context(ctx: dict[str, Any]) -> str:
    if not ctx:
        return "אין שרטוט פתוח."
    lines = [
        f"שם קובץ: {ctx.get('fileName') or 'ללא'}",
        f"מספר שכבות: {ctx.get('layerCount', 0)}",
        f"מספר ישויות: {ctx.get('entityCount', 0)}",
        f"מספר נקודות גבול: {ctx.get('pointCount', 0)}",
    ]
    blocks = ctx.get("blocks") or []
    if blocks:
        lines.append("גושים:")
        for b in blocks:
            lines.append(
                f"  - גוש {b.get('id')} (סטטוס {b.get('status')}, {b.get('parcels')} חלקות)"
            )
    return "\n".join(lines)


@router.post("/agent", response_model=AgentResponse)
async def agent(req: AgentRequest) -> AgentResponse:
    # Pass the requested model straight through; the gateway validates it.
    model = (req.model or DEFAULT_MODEL).strip() or DEFAULT_MODEL

    api_key = os.environ.get("ANTHROPIC_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="ANTHROPIC_API_KEY is not configured on the server.",
        )

    # Imported lazily so the service can start (and /convert work) without the SDK.
    try:
        from anthropic import Anthropic
    except ImportError:
        raise HTTPException(status_code=503, detail="anthropic SDK not installed")

    # Route through the MAPI gateway when ANTHROPIC_BASE_URL is set; otherwise the
    # SDK talks to api.anthropic.com directly (useful for local dev).
    base_url = os.environ.get("ANTHROPIC_BASE_URL")
    client = Anthropic(api_key=api_key, base_url=base_url) if base_url else Anthropic(api_key=api_key)
    user_content = (
        f"הקשר השרטוט:\n{_format_context(req.context)}\n\n"
        f"שאלת המשתמש:\n{req.message}"
    )

    try:
        msg = client.messages.create(
            model=model,
            max_tokens=1024,
            system=SYSTEM_PROMPT,
            messages=[{"role": "user", "content": user_content}],
        )
    except Exception as exc:  # noqa: BLE001 — surface any SDK/API error to the client
        raise HTTPException(status_code=502, detail=f"Claude API error: {exc}")

    reply = "".join(
        block.text for block in msg.content if getattr(block, "type", None) == "text"
    )
    return AgentResponse(reply=reply or "(אין תשובה)", model=model)
