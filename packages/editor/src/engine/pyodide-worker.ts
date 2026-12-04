/// <reference lib="webworker" />
// SOICAD — Pyodide worker.
// Runs Python (ezdxf) inside the browser via WebAssembly, off the main thread.
// The main thread sends raw DXF bytes; this worker parses them and returns
// a plain JSON DrawingData structure.

// Pyodide runtime + packages. Served from the CDN for now; for the air-gapped
// mapi environment these assets (and the ezdxf wheel) should be self-hosted —
// the npm `pyodide` package + a vendored wheel make that a drop-in change.
const PYODIDE_VERSION = '0.27.7'
const PYODIDE_INDEX_URL = `https://cdn.jsdelivr.net/pyodide/v${PYODIDE_VERSION}/full/`

// The Python side: parse a DXF document into a JSON-serialisable dict.
// ezdxf is installed via micropip on first use.
const PYTHON_PARSER = `
import ezdxf
from ezdxf import recover
import io
import json
import math


def _pt(v):
    """Normalise an ezdxf Vec3/tuple to a {x,y,z} dict."""
    try:
        return {"x": float(v[0]), "y": float(v[1]), "z": float(v[2]) if len(v) > 2 else 0.0}
    except Exception:
        return {"x": float(v.x), "y": float(v.y), "z": float(getattr(v, "z", 0.0))}


def _extract(e):
    t = e.dxftype()
    try:
        if t == "LINE":
            return {"start": _pt(e.dxf.start), "end": _pt(e.dxf.end)}
        if t == "CIRCLE":
            return {"center": _pt(e.dxf.center), "radius": float(e.dxf.radius)}
        if t == "ARC":
            return {
                "center": _pt(e.dxf.center),
                "radius": float(e.dxf.radius),
                "startAngle": float(e.dxf.start_angle),
                "endAngle": float(e.dxf.end_angle),
            }
        if t == "LWPOLYLINE":
            pts = [{"x": float(p[0]), "y": float(p[1]), "z": 0.0} for p in e.get_points("xy")]
            bulges = [float(p[4]) for p in e.get_points("xyseb")]
            return {"points": pts, "closed": bool(e.closed), "bulges": bulges}
        if t == "POLYLINE":
            pts = [_pt(v.dxf.location) for v in e.vertices]
            return {"points": pts, "closed": bool(e.is_closed)}
        if t == "TEXT":
            return {
                "text": e.dxf.text,
                "insert": _pt(e.dxf.insert),
                "height": float(e.dxf.height),
                "rotation": float(e.dxf.rotation),
                "style": e.dxf.style,
            }
        if t == "MTEXT":
            return {
                "text": e.plain_text(),
                "insert": _pt(e.dxf.insert),
                "height": float(e.dxf.char_height),
                "rotation": float(e.dxf.rotation),
                "style": e.dxf.style,
            }
        if t == "INSERT":
            return {
                "name": e.dxf.name,
                "insert": _pt(e.dxf.insert),
                "xScale": float(e.dxf.xscale),
                "yScale": float(e.dxf.yscale),
                "rotation": float(e.dxf.rotation),
            }
        if t == "POINT":
            return {"location": _pt(e.dxf.location)}
        if t == "ELLIPSE":
            return {
                "center": _pt(e.dxf.center),
                "majorAxis": _pt(e.dxf.major_axis),
                "ratio": float(e.dxf.ratio),
                "startParam": float(e.dxf.start_param),
                "endParam": float(e.dxf.end_param),
            }
        if t == "SPLINE":
            return {
                "controlPoints": [_pt(p) for p in e.control_points],
                "degree": int(e.dxf.degree),
                "closed": bool(e.closed),
            }
    except Exception as ex:
        return {"_error": str(ex)}
    return {}


def _entity(e):
    return {
        "handle": e.dxf.handle or "",
        "type": e.dxftype(),
        "layer": e.dxf.layer,
        "color": int(getattr(e.dxf, "color", 256)),
        "data": _extract(e),
    }


def parse_dxf(dxf_bytes):
    # dxf_bytes arrives from JS as a memoryview/JsProxy; normalise to Python bytes.
    if hasattr(dxf_bytes, "to_py"):
        dxf_bytes = dxf_bytes.to_py()
    data = bytes(dxf_bytes)
    # Use recover mode from a binary stream: ezdxf detects the DXF code page
    # (Hebrew files are often ANSI_1255) and tolerates minor structural issues
    # and embedded binary (e.g. preview thumbnails) that trip the strict reader.
    doc, _auditor = recover.read(io.BytesIO(data))
    msp = doc.modelspace()

    layers = []
    for l in doc.layers:
        layers.append({
            "name": l.dxf.name,
            "color": int(l.dxf.color),
            "visible": bool(l.is_on()),
            "locked": bool(l.is_locked()),
            "frozen": bool(l.is_frozen()),
        })

    entities = [_entity(e) for e in msp]

    blocks = {}
    for blk in doc.blocks:
        name = blk.name
        if name.startswith("*"):  # anonymous/model/paper space
            continue
        blocks[name] = {
            "name": name,
            "basePoint": _pt(blk.block.dxf.base_point) if blk.block else {"x": 0, "y": 0, "z": 0},
            "entities": [_entity(e) for e in blk],
        }

    # Bounding box across all model-space geometry.
    minx = miny = math.inf
    maxx = maxy = -math.inf
    for e in msp:
        try:
            for p in _entity_points(e):
                minx = min(minx, p[0]); maxx = max(maxx, p[0])
                miny = min(miny, p[1]); maxy = max(maxy, p[1])
        except Exception:
            pass
    bounds = None
    if minx != math.inf:
        bounds = {"minX": minx, "minY": miny, "maxX": maxx, "maxY": maxy}

    return json.dumps({
        "layers": layers,
        "entities": entities,
        "blocks": blocks,
        "bounds": bounds,
        "sourceFormat": "dxf",
        "dxfVersion": doc.dxfversion,
    })


def _entity_points(e):
    t = e.dxftype()
    if t == "LINE":
        return [(e.dxf.start[0], e.dxf.start[1]), (e.dxf.end[0], e.dxf.end[1])]
    if t in ("CIRCLE", "ARC"):
        c, r = e.dxf.center, e.dxf.radius
        return [(c[0] - r, c[1] - r), (c[0] + r, c[1] + r)]
    if t == "LWPOLYLINE":
        return [(p[0], p[1]) for p in e.get_points("xy")]
    if t in ("TEXT", "MTEXT", "INSERT", "POINT"):
        p = e.dxf.insert if t in ("TEXT", "MTEXT", "INSERT") else e.dxf.location
        return [(p[0], p[1])]
    return []
`

type WorkerRequest =
  | { id: number; type: 'init' }
  | { id: number; type: 'parse'; payload: Uint8Array }

type WorkerResponse =
  | { id: number; type: 'ready' }
  | { id: number; type: 'result'; payload: string }
  | { id: number; type: 'progress'; message: string }
  | { id: number; type: 'error'; message: string }

interface PyodideInterface {
  loadPackage(names: string[]): Promise<void>
  runPythonAsync(code: string): Promise<unknown>
  globals: {
    get(name: string): (...args: unknown[]) => unknown
  }
}

let pyodide: PyodideInterface | null = null
let initPromise: Promise<void> | null = null

function post(msg: WorkerResponse) {
  ;(self as unknown as Worker).postMessage(msg)
}

async function initPyodide(reqId: number): Promise<void> {
  if (pyodide) return
  if (initPromise) return initPromise

  initPromise = (async () => {
    post({ id: reqId, type: 'progress', message: 'טוען את מנוע Python (WASM)…' })
    // Classic worker: pull in Pyodide's UMD loader, which exposes a global
    // `loadPyodide`. It resolves its own stdlib/wasm assets from indexURL.
    ;(self as unknown as { importScripts: (url: string) => void }).importScripts(
      `${PYODIDE_INDEX_URL}pyodide.js`,
    )
    const load = (self as unknown as {
      loadPyodide: (opts: { indexURL: string }) => Promise<PyodideInterface>
    }).loadPyodide
    pyodide = await load({ indexURL: PYODIDE_INDEX_URL })

    post({ id: reqId, type: 'progress', message: 'מתקין ספריית ezdxf…' })
    await pyodide.loadPackage(['micropip'])
    await pyodide.runPythonAsync(`
import micropip
await micropip.install("ezdxf")
`)

    post({ id: reqId, type: 'progress', message: 'מכין את מנתח ה-DXF…' })
    await pyodide.runPythonAsync(PYTHON_PARSER)
  })()

  return initPromise
}

self.onmessage = async (ev: MessageEvent<WorkerRequest>) => {
  const req = ev.data
  try {
    if (req.type === 'init') {
      await initPyodide(req.id)
      post({ id: req.id, type: 'ready' })
      return
    }

    if (req.type === 'parse') {
      await initPyodide(req.id)
      if (!pyodide) throw new Error('Pyodide failed to initialise')
      post({ id: req.id, type: 'progress', message: 'מנתח את השרטוט…' })
      const parse = pyodide.globals.get('parse_dxf')
      const result = parse(req.payload) as string
      post({ id: req.id, type: 'result', payload: result })
      return
    }
  } catch (err) {
    post({
      id: req.id,
      type: 'error',
      message: err instanceof Error ? err.message : String(err),
    })
  }
}
