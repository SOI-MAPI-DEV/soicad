"""SOICAD editor backend.

A thin FastAPI service with two jobs the browser can't do on its own:

  * POST /api/convert  — DWG -> DXF via the ODA File Converter (DWG is a
    proprietary format; ezdxf/WASM can't read it directly).
  * POST /api/agent    — proxy to the Claude API for the in-editor AI drawer,
    using the model the backoffice selected.

Everything else (DXF parsing, rendering, QA) runs client-side in WASM.
"""

from __future__ import annotations

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from routers import agent, convert

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="SOICAD Editor Backend", version="0.1.0")

# The editor is served from a different origin in dev (Vite on :5173).
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # tighten to the mapi domains before production
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(convert.router, prefix="/api")
app.include_router(agent.router, prefix="/api")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "soicad-editor-backend"}
