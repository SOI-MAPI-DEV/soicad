// SOICAD — hit testing for selection.
// Given a world-space click and a tolerance (also in world units), find the
// nearest entity within tolerance. Simple distance checks per entity type.

import type {
  DrawingData,
  Entity,
  LineData,
  CircleData,
  PolylineData,
  TextData,
  PointData,
  Point2D,
} from '../../engine/types'

export function hitTest(
  drawing: DrawingData,
  world: Point2D,
  tolerance: number,
): Entity | null {
  let best: { entity: Entity; dist: number } | null = null

  for (const e of drawing.entities) {
    const d = entityDistance(e, world)
    if (d === null) continue
    if (d <= tolerance && (!best || d < best.dist)) {
      best = { entity: e, dist: d }
    }
  }
  return best?.entity ?? null
}

function entityDistance(e: Entity, p: Point2D): number | null {
  switch (e.type) {
    case 'LINE': {
      const d = e.data as LineData
      return distToSegment(p, d.start, d.end)
    }
    case 'CIRCLE': {
      const d = e.data as CircleData
      return Math.abs(Math.hypot(p.x - d.center.x, p.y - d.center.y) - d.radius)
    }
    case 'LWPOLYLINE':
    case 'POLYLINE': {
      const d = e.data as PolylineData
      if (!d.points || d.points.length < 2) return null
      let min = Infinity
      for (let i = 0; i < d.points.length - 1; i++) {
        min = Math.min(min, distToSegment(p, d.points[i], d.points[i + 1]))
      }
      if (d.closed) {
        min = Math.min(
          min,
          distToSegment(p, d.points[d.points.length - 1], d.points[0]),
        )
      }
      return min
    }
    case 'TEXT':
    case 'MTEXT': {
      const d = e.data as TextData
      return Math.hypot(p.x - d.insert.x, p.y - d.insert.y)
    }
    case 'POINT': {
      const d = e.data as PointData
      return Math.hypot(p.x - d.location.x, p.y - d.location.y)
    }
    default:
      return null
  }
}

function distToSegment(p: Point2D, a: Point2D, b: Point2D): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const lenSq = dx * dx + dy * dy
  if (lenSq === 0) return Math.hypot(p.x - a.x, p.y - a.y)
  let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq
  t = Math.max(0, Math.min(1, t))
  const projX = a.x + t * dx
  const projY = a.y + t * dy
  return Math.hypot(p.x - projX, p.y - projY)
}
