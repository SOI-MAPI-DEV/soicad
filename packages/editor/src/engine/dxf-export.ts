// SOICAD — minimal DXF writer (ASCII R12).
// Exports the current entity set back to a DXF the user can re-open in AutoCAD
// or any CAD tool. R12 is the simplest widely-supported dialect: group-code /
// value pairs, no handles or classes required. This covers the entity types the
// editor can create; richer round-tripping (through ezdxf on the backend) is a
// later step, but this closes the loop for the POC.

import type {
  Entity,
  Layer,
  LineData,
  CircleData,
  ArcData,
  PolylineData,
  TextData,
  PointData,
} from './types'

/** Append a group-code / value pair. */
function g(lines: string[], code: number, value: string | number) {
  lines.push(String(code))
  lines.push(String(value))
}

export function exportDxf(entities: Entity[], layers: Layer[]): string {
  const out: string[] = []

  // HEADER — just the ACAD version.
  g(out, 0, 'SECTION')
  g(out, 2, 'HEADER')
  g(out, 9, '$ACADVER')
  g(out, 1, 'AC1009') // R12
  g(out, 0, 'ENDSEC')

  // TABLES — layer definitions.
  g(out, 0, 'SECTION')
  g(out, 2, 'TABLES')
  g(out, 0, 'TABLE')
  g(out, 2, 'LAYER')
  g(out, 70, layers.length || 1)
  if (layers.length === 0) {
    writeLayer(out, { name: '0', color: 7, visible: true, locked: false, frozen: false })
  } else {
    for (const l of layers) writeLayer(out, l)
  }
  g(out, 0, 'ENDTAB')
  g(out, 0, 'ENDSEC')

  // ENTITIES.
  g(out, 0, 'SECTION')
  g(out, 2, 'ENTITIES')
  for (const e of entities) writeEntity(out, e)
  g(out, 0, 'ENDSEC')

  g(out, 0, 'EOF')
  return out.join('\r\n') + '\r\n'
}

function writeLayer(out: string[], l: Layer) {
  g(out, 0, 'LAYER')
  g(out, 2, l.name)
  g(out, 70, l.frozen ? 1 : 0)
  g(out, 62, l.visible ? Math.abs(l.color) || 7 : -(Math.abs(l.color) || 7))
  g(out, 6, 'CONTINUOUS')
}

function writeEntity(out: string[], e: Entity) {
  const layer = e.layer || '0'
  const color = e.color ?? 256
  const common = () => {
    g(out, 8, layer)
    if (color !== 256) g(out, 62, color)
  }
  const d = e.data as Record<string, unknown>

  switch (e.type) {
    case 'LINE': {
      const l = e.data as LineData
      g(out, 0, 'LINE')
      common()
      g(out, 10, l.start.x); g(out, 20, l.start.y); g(out, 30, l.start.z ?? 0)
      g(out, 11, l.end.x); g(out, 21, l.end.y); g(out, 31, l.end.z ?? 0)
      break
    }
    case 'CIRCLE': {
      const c = e.data as CircleData
      g(out, 0, 'CIRCLE')
      common()
      g(out, 10, c.center.x); g(out, 20, c.center.y); g(out, 30, c.center.z ?? 0)
      g(out, 40, c.radius)
      break
    }
    case 'ARC': {
      const a = e.data as ArcData
      g(out, 0, 'ARC')
      common()
      g(out, 10, a.center.x); g(out, 20, a.center.y); g(out, 30, a.center.z ?? 0)
      g(out, 40, a.radius)
      g(out, 50, a.startAngle); g(out, 51, a.endAngle)
      break
    }
    case 'LWPOLYLINE':
    case 'POLYLINE': {
      const p = e.data as PolylineData
      // R12 uses the old POLYLINE/VERTEX form.
      g(out, 0, 'POLYLINE')
      common()
      g(out, 66, 1) // vertices follow
      g(out, 70, p.closed ? 1 : 0)
      for (const pt of p.points ?? []) {
        g(out, 0, 'VERTEX')
        g(out, 8, layer)
        g(out, 10, pt.x); g(out, 20, pt.y); g(out, 30, pt.z ?? 0)
      }
      g(out, 0, 'SEQEND')
      g(out, 8, layer)
      break
    }
    case 'TEXT':
    case 'MTEXT': {
      const t = e.data as TextData
      g(out, 0, 'TEXT')
      common()
      g(out, 10, t.insert.x); g(out, 20, t.insert.y); g(out, 30, t.insert.z ?? 0)
      g(out, 40, t.height || 2.5)
      g(out, 1, t.text ?? '')
      if (t.rotation) g(out, 50, t.rotation)
      break
    }
    case 'POINT': {
      const pt = e.data as PointData
      g(out, 0, 'POINT')
      common()
      g(out, 10, pt.location.x); g(out, 20, pt.location.y); g(out, 30, pt.location.z ?? 0)
      break
    }
    case 'INSERT': {
      g(out, 0, 'INSERT')
      common()
      g(out, 2, String(d.name ?? ''))
      const ins = d.insert as { x: number; y: number; z?: number }
      g(out, 10, ins.x); g(out, 20, ins.y); g(out, 30, ins.z ?? 0)
      break
    }
    default:
      // Unsupported type: skip rather than emit invalid DXF.
      break
  }
}
