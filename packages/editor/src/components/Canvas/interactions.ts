// SOICAD — tool interaction state machine.
// Each drawing/measuring tool collects points over several clicks. This module
// holds the transient state ("I have the first point, waiting for the second")
// and, when a tool completes, produces either a new Entity (draw tools) or a
// measurement result (measure tools). It is UI-framework-agnostic: the Canvas
// feeds it clicks and the moving cursor, and reads back what to preview/commit.

import type { Entity, Point2D } from '../../engine/types'
import type { ToolId } from '../../store/drawing'
import { newEntityHandle } from '../../store/editing'

/** A committed result from a tool interaction. */
export type InteractionResult =
  | { kind: 'entity'; entity: Entity }
  | { kind: 'measure'; text: string }
  | { kind: 'none' }

/** What to draw as a live preview while the tool is mid-interaction. */
export interface Preview {
  tool: ToolId
  points: Point2D[]
  cursor: Point2D | null
}

/** Tools that collect points on the canvas (vs. select/pan). */
const POINT_TOOLS: ToolId[] = [
  'line',
  'polyline',
  'circle',
  'arc',
  'rectangle',
  'distance',
  'area',
  'angle',
  'add-frontage',
]

export function isPointTool(tool: ToolId): boolean {
  return POINT_TOOLS.includes(tool)
}

/**
 * Manages the point-collection lifecycle for the active tool.
 * Usage from the Canvas:
 *   - onClick(worldPoint) → may return a result when the tool completes
 *   - setCursor(worldPoint) → updates the live preview
 *   - reset() → on tool change / Escape
 */
export class ToolInteraction {
  private tool: ToolId
  private points: Point2D[] = []
  private cursor: Point2D | null = null
  private layer: string

  constructor(tool: ToolId, layer: string) {
    this.tool = tool
    this.layer = layer
  }

  setLayer(layer: string) {
    this.layer = layer
  }

  setCursor(p: Point2D) {
    this.cursor = p
  }

  getPreview(): Preview {
    return { tool: this.tool, points: [...this.points], cursor: this.cursor }
  }

  reset() {
    this.points = []
    this.cursor = null
  }

  /** How many clicks this tool needs before it commits (0 = variable, e.g. polyline). */
  private requiredPoints(): number {
    switch (this.tool) {
      case 'line':
      case 'distance':
      case 'circle':
        return 2
      case 'arc':
      case 'angle':
        return 3
      case 'rectangle':
        return 2
      case 'polyline':
      case 'area':
      case 'add-frontage':
        return 0 // finished explicitly (double-click / Enter)
      default:
        return 0
    }
  }

  /** Register a click. Returns a result if the tool completed, else 'none'. */
  click(p: Point2D): InteractionResult {
    this.points.push(p)
    const need = this.requiredPoints()
    if (need > 0 && this.points.length >= need) {
      const result = this.commit()
      this.reset()
      return result
    }
    return { kind: 'none' }
  }

  /** Finish a variable-length tool (polyline/area): double-click or Enter. */
  finish(): InteractionResult {
    const result = this.commit()
    this.reset()
    return result
  }

  private commit(): InteractionResult {
    const pts = this.points
    switch (this.tool) {
      case 'line':
        if (pts.length < 2) return { kind: 'none' }
        return this.entity('LINE', { start: xyz(pts[0]), end: xyz(pts[1]) })

      case 'rectangle': {
        if (pts.length < 2) return { kind: 'none' }
        const [a, b] = pts
        const corners = [
          { x: a.x, y: a.y },
          { x: b.x, y: a.y },
          { x: b.x, y: b.y },
          { x: a.x, y: b.y },
        ].map(xyz)
        return this.entity('LWPOLYLINE', { points: corners, closed: true })
      }

      case 'polyline':
        if (pts.length < 2) return { kind: 'none' }
        return this.entity('LWPOLYLINE', { points: pts.map(xyz), closed: false })

      case 'circle': {
        if (pts.length < 2) return { kind: 'none' }
        const r = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        return this.entity('CIRCLE', { center: xyz(pts[0]), radius: r })
      }

      case 'arc': {
        if (pts.length < 3) return { kind: 'none' }
        const arc = arcFrom3Points(pts[0], pts[1], pts[2])
        if (!arc) return { kind: 'none' }
        return this.entity('ARC', arc)
      }

      // ── measurements ──
      case 'distance': {
        if (pts.length < 2) return { kind: 'none' }
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        return { kind: 'measure', text: `מרחק: ${d.toFixed(3)} מ'` }
      }
      case 'area': {
        if (pts.length < 3) return { kind: 'none' }
        return { kind: 'measure', text: `שטח: ${polygonArea(pts).toFixed(3)} מ"ר` }
      }
      case 'angle': {
        if (pts.length < 3) return { kind: 'none' }
        return { kind: 'measure', text: `זווית: ${angleAt(pts[1], pts[0], pts[2]).toFixed(2)}°` }
      }

      default:
        return { kind: 'none' }
    }
  }

  private entity(type: Entity['type'], data: Record<string, unknown>): InteractionResult {
    return {
      kind: 'entity',
      entity: {
        handle: newEntityHandle(),
        type,
        layer: this.layer,
        color: 256, // BYLAYER
        data,
      },
    }
  }
}

// ── geometry ────────────────────────────────────────────────────────────────

function xyz(p: Point2D) {
  return { x: p.x, y: p.y, z: 0 }
}

/** Signed polygon area via the shoelace formula (absolute value returned). */
export function polygonArea(pts: Point2D[]): number {
  let sum = 0
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    sum += a.x * b.y - b.x * a.y
  }
  return Math.abs(sum) / 2
}

/** Interior angle at vertex `v` between rays to `a` and `b`, in degrees. */
export function angleAt(v: Point2D, a: Point2D, b: Point2D): number {
  const a1 = Math.atan2(a.y - v.y, a.x - v.x)
  const a2 = Math.atan2(b.y - v.y, b.x - v.x)
  let deg = ((a2 - a1) * 180) / Math.PI
  deg = Math.abs(deg)
  if (deg > 180) deg = 360 - deg
  return deg
}

/** Build an ARC (center, radius, start/end angle in degrees) through 3 points. */
export function arcFrom3Points(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D,
): { center: { x: number; y: number; z: number }; radius: number; startAngle: number; endAngle: number } | null {
  const ax = p1.x, ay = p1.y
  const bx = p2.x, by = p2.y
  const cx = p3.x, cy = p3.y
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by))
  if (Math.abs(d) < 1e-9) return null // collinear
  const ux =
    ((ax * ax + ay * ay) * (by - cy) +
      (bx * bx + by * by) * (cy - ay) +
      (cx * cx + cy * cy) * (ay - by)) /
    d
  const uy =
    ((ax * ax + ay * ay) * (cx - bx) +
      (bx * bx + by * by) * (ax - cx) +
      (cx * cx + cy * cy) * (bx - ax)) /
    d
  const center = { x: ux, y: uy, z: 0 }
  const radius = Math.hypot(ax - ux, ay - uy)
  const startAngle = (Math.atan2(ay - uy, ax - ux) * 180) / Math.PI
  const endAngle = (Math.atan2(cy - uy, cx - ux) * 180) / Math.PI
  return { center, radius, startAngle, endAngle }
}
