// SOICAD — snapping.
// Finds the nearest "object snap" point (endpoint / midpoint / center) to a world
// cursor position, within a world-space tolerance. Returns the snapped point and
// its kind so the Canvas can draw the right marker.

import type {
  Entity,
  LineData,
  CircleData,
  ArcData,
  PolylineData,
  Point2D,
} from '../../engine/types'

export type SnapKind = 'endpoint' | 'midpoint' | 'center' | 'none'

export interface SnapResult {
  point: Point2D
  kind: SnapKind
  /** Handle of the entity the snap belongs to, if any. */
  handle?: string
}

interface Candidate {
  point: Point2D
  kind: SnapKind
  handle?: string
}

/** Collect snap candidates from a single entity. */
function candidatesFor(e: Entity): Candidate[] {
  const out: Candidate[] = []
  const mid = (a: Point2D, b: Point2D): Point2D => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

  switch (e.type) {
    case 'LINE': {
      const d = e.data as LineData
      out.push({ point: d.start, kind: 'endpoint', handle: e.handle })
      out.push({ point: d.end, kind: 'endpoint', handle: e.handle })
      out.push({ point: mid(d.start, d.end), kind: 'midpoint', handle: e.handle })
      break
    }
    case 'CIRCLE': {
      const d = e.data as CircleData
      out.push({ point: d.center, kind: 'center', handle: e.handle })
      break
    }
    case 'ARC': {
      const d = e.data as ArcData
      out.push({ point: d.center, kind: 'center', handle: e.handle })
      // Arc endpoints.
      const s = (d.startAngle * Math.PI) / 180
      const en = (d.endAngle * Math.PI) / 180
      out.push({
        point: { x: d.center.x + d.radius * Math.cos(s), y: d.center.y + d.radius * Math.sin(s) },
        kind: 'endpoint',
        handle: e.handle,
      })
      out.push({
        point: { x: d.center.x + d.radius * Math.cos(en), y: d.center.y + d.radius * Math.sin(en) },
        kind: 'endpoint',
        handle: e.handle,
      })
      break
    }
    case 'LWPOLYLINE':
    case 'POLYLINE': {
      const d = e.data as PolylineData
      const pts = d.points ?? []
      for (let i = 0; i < pts.length; i++) {
        out.push({ point: pts[i], kind: 'endpoint', handle: e.handle })
        if (i < pts.length - 1) out.push({ point: mid(pts[i], pts[i + 1]), kind: 'midpoint', handle: e.handle })
      }
      if (d.closed && pts.length > 1) {
        out.push({ point: mid(pts[pts.length - 1], pts[0]), kind: 'midpoint', handle: e.handle })
      }
      break
    }
  }
  return out
}

/**
 * Find the best snap point near `cursor`. `tolerance` is in world units
 * (caller converts from a pixel radius). Endpoints beat midpoints beat centers
 * at equal distance, since endpoints are what surveyors most often want.
 */
export function findSnap(
  entities: Entity[],
  cursor: Point2D,
  tolerance: number,
): SnapResult {
  const priority: Record<SnapKind, number> = { endpoint: 0, midpoint: 1, center: 2, none: 9 }
  let best: { cand: Candidate; dist: number } | null = null

  for (const e of entities) {
    for (const c of candidatesFor(e)) {
      const dist = Math.hypot(c.point.x - cursor.x, c.point.y - cursor.y)
      if (dist > tolerance) continue
      if (
        !best ||
        dist < best.dist - 1e-9 ||
        (Math.abs(dist - best.dist) < 1e-9 && priority[c.kind] < priority[best.cand.kind])
      ) {
        best = { cand: c, dist }
      }
    }
  }

  if (!best) return { point: cursor, kind: 'none' }
  return { point: best.cand.point, kind: best.cand.kind, handle: best.cand.handle }
}
