"""DWG -> DXF conversion via the ODA File Converter.

The ODA File Converter is a free CLI from the Open Design Alliance. It runs
headless and converts a whole input directory. We write the uploaded DWG to a
temp dir, run the converter, and stream back the resulting DXF.

Set the path to the binary with the ODA_CONVERTER_PATH env var. On the POC
machine this is typically:
  Windows: C:/Program Files/ODA/ODAFileConverter <ver>/ODAFileConverter.exe
  Linux  : /usr/bin/ODAFileConverter
"""

from __future__ import annotations

import os
import subprocess
import tempfile
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import Response

router = APIRouter()

ODA_PATH = os.environ.get("ODA_CONVERTER_PATH", "ODAFileConverter")
# Output DXF version; ACAD2018 is widely compatible with ezdxf.
OUTPUT_VERSION = os.environ.get("ODA_OUTPUT_VERSION", "ACAD2018")


@router.post("/convert")
async def convert_dwg(file: UploadFile = File(...)) -> Response:
    name = (file.filename or "drawing.dwg").lower()
    if not name.endswith(".dwg"):
        raise HTTPException(status_code=400, detail="Only .dwg files are accepted")

    data = await file.read()

    with tempfile.TemporaryDirectory() as tmp:
        in_dir = Path(tmp) / "in"
        out_dir = Path(tmp) / "out"
        in_dir.mkdir()
        out_dir.mkdir()

        in_file = in_dir / "drawing.dwg"
        in_file.write_bytes(data)

        # ODAFileConverter <in> <out> <outVer> <outType> <recurse> <audit> [filter]
        cmd = [
            ODA_PATH,
            str(in_dir),
            str(out_dir),
            OUTPUT_VERSION,
            "DXF",
            "0",  # recurse
            "1",  # audit/repair
            "*.DWG",
        ]
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                timeout=120,
                check=False,
            )
        except FileNotFoundError:
            raise HTTPException(
                status_code=503,
                detail=(
                    "ODA File Converter not found. Set ODA_CONVERTER_PATH to the "
                    "installed binary."
                ),
            )
        except subprocess.TimeoutExpired:
            raise HTTPException(status_code=504, detail="Conversion timed out")

        dxf_files = list(out_dir.glob("*.dxf")) + list(out_dir.glob("*.DXF"))
        if not dxf_files:
            detail = proc.stderr.decode("utf-8", "replace")[:500] or "no output produced"
            raise HTTPException(status_code=500, detail=f"Conversion failed: {detail}")

        dxf_bytes = dxf_files[0].read_bytes()

    return Response(
        content=dxf_bytes,
        media_type="application/dxf",
        headers={"Content-Disposition": 'attachment; filename="converted.dxf"'},
    )
