// SOICAD — Canvas 2D renderer.
// Draws DXF entities and the cadastral overlay. Pure functions over a
// CanvasRenderingContext2D; no React here.

import type {
  DrawingData,
  BlockDef,
  Entity,
  LineData,
  CircleData,
  ArcData,
  PolylineData,
  TextData,
  InsertData,
  PointData,
  CadastralModel,
  CadastralStatus,
} from '../../engine/types'
import type { Viewport } from '../../store/drawing'
import { worldToScreen, type ScreenSize } from './viewport'

// AutoCAD Color Index → CSS. Minimal map for the common indices; the rest
// fall back to a neutral ink color that reads in both themes.
const ACI: Record<number, string> = {
  1: '#e23b3b', // red
  2: '#e2d93b', // yellow
  3: '#49c26a', // green
  4: '#3bc9e2', // cyan
  5: '#4a6ee0', // blue
  6: '#c44ae0', // magenta
  7: '#d6d6d6', // white/black → light ink
  8: '#808080',
  9: '#b0b0b0',
}

function aciColor(index: number | undefined): string {
  if (index === undefined || index === 256 || index === 0) return '#c8c8c8' // BYLAYER fallback
  return ACI[index] ?? '#c8c8c8'
}

/** Cadastral status → stroke color (used for the overlay, not raw DXF). */
export const STATUS_COLORS: Record<CadastralStatus, string> = {
  new: '#2ecc71', // green
  existing: '#d6d6d6', // neutral
  cancelled: '#e74c3c', // red
}

export interface RenderOptions {
  viewport: Viewport
  size: ScreenSize
  layerVisibility: Record<string, boolean>
  selectedHandles: Set<string>
  /** User-created/modified entities overlaid on the parsed drawing. */
  editedEntities: Record<string, Entity | null>
  /** Device pixel ratio for crisp lines on HiDPI. */
  dpr: number
}

/** Merge parsed + edited entities (edits override, tombstones remove, new append). */
function resolveEntities(
  drawing: DrawingData | null,
  edited: Record<string, Entity | null>,
): Entity[] {
  const base = drawing?.entities ?? []
  const out: Entity[] = []
  const seen = new Set<string>()
  for (const e of base) {
    const ed = edited[e.handle]
    if (ed === null) continue
    out.push(ed ?? e)
    seen.add(e.handle)
  }
  for (const [handle, ent] of Object.entries(edited)) {
    if (ent && !seen.has(handle)) out.push(ent)
  }
  return out
}

export function renderDrawing(
  ctx: CanvasRenderingContext2D,
  drawing: DrawingData | null,
  cadastral: CadastralModel,
  opts: RenderOptions,
) {
  const { viewport, size, layerVisibility, selectedHandles, editedEntities } = opts

  ctx.save()
  ctx.clearRect(0, 0, size.width, size.height)

  // Background.
  ctx.fillStyle = '#1b1d21'
  ctx.fillRect(0, 0, size.width, size.height)

  const blocks = drawing?.blocks ?? {}
  for (const e of resolveEntities(drawing, editedEntities)) {
    if (layerVisibility[e.layer] === false) continue
    const selected = selectedHandles.has(e.handle)
    drawEntity(ctx, e, blocks, viewport, size, selected)
  }

  drawCadastralOverlay(ctx, cadastral, viewport, size)
  ctx.restore()
}

function strokeStyleFor(e: Entity, selected: boolean): { color: string; width: number } {
  if (selected) return { color: '#ffd23b', width: 2 }
  return { color: aciColor(e.color), width: 1 }
}

function drawEntity(
  ctx: CanvasRenderingContext2D,
  e: Entity,
  blocks: Record<string, BlockDef>,
  vp: Viewport,
  size: ScreenSize,
  selected: boolean,
) {
  const { color, width } = strokeStyleFor(e, selected)
  ctx.strokeStyle = color
  ctx.fillStyle = color
  ctx.lineWidth = width

  switch (e.type) {
    case 'LINE': {
      const d = e.data as LineData
      const a = worldToScreen(d.start, vp, size)
      const b = worldToScreen(d.end, vp, size)
      ctx.beginPath()
      ctx.moveTo(a.x, a.y)
      ctx.lineTo(b.x, b.y)
      ctx.stroke()
      break
    }
    case 'CIRCLE': {
      const d = e.data as CircleData
      const c = worldToScreen(d.center, vp, size)
      ctx.beginPath()
      ctx.arc(c.x, c.y, d.radius * vp.scale, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'ARC': {
      const d = e.data as ArcData
      const c = worldToScreen(d.center, vp, size)
      // World angles are CCW from +X; screen Y is flipped so we negate angles
      // and swap start/end to keep the correct sweep.
      const start = (-d.endAngle * Math.PI) / 180
      const end = (-d.startAngle * Math.PI) / 180
      ctx.beginPath()
      ctx.arc(c.x, c.y, d.radius * vp.scale, start, end)
      ctx.stroke()
      break
    }
    case 'LWPOLYLINE':
    case 'POLYLINE': {
      const d = e.data as PolylineData
      if (!d.points?.length) break
      ctx.beginPath()
      d.points.forEach((p, i) => {
        const s = worldToScreen(p, vp, size)
        if (i === 0) ctx.moveTo(s.x, s.y)
        else ctx.lineTo(s.x, s.y)
      })
      if (d.closed) ctx.closePath()
      ctx.stroke()
      break
    }
    case 'TEXT':
    case 'MTEXT': {
      const d = e.data as TextData
      const pos = worldToScreen(d.insert, vp, size)
      const px = Math.max(d.height * vp.scale, 8)
      ctx.save()
      ctx.translate(pos.x, pos.y)
      if (d.rotation) ctx.rotate((-d.rotation * Math.PI) / 180)
      ctx.font = `${px}px "Heebo", "Noto Sans Hebrew", sans-serif`
      // Hebrew support: RTL direction so mixed Hebrew/Latin lays out correctly.
      ctx.direction = 'rtl'
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(d.text, 0, 0)
      ctx.restore()
      break
    }
    case 'POINT': {
      const d = e.data as PointData
      const p = worldToScreen(d.location, vp, size)
      ctx.beginPath()
      ctx.arc(p.x, p.y, 2, 0, Math.PI * 2)
      ctx.fill()
      break
    }
    case 'INSERT': {
      const d = e.data as InsertData
      drawBlockRef(ctx, d, blocks, vp, size, selected)
      break
    }
    default:
      // Unsupported entity types are skipped for the POC.
      break
  }
}

function drawBlockRef(
  ctx: CanvasRenderingContext2D,
  ins: InsertData,
  blocks: Record<string, BlockDef>,
  vp: Viewport,
  size: ScreenSize,
  selected: boolean,
) {
  const def = blocks[ins.name]
  if (!def) {
    // No definition available: mark the insertion point so it isn't invisible.
    const p = worldToScreen(ins.insert, vp, size)
    ctx.strokeStyle = selected ? '#ffd23b' : '#888'
    ctx.strokeRect(p.x - 3, p.y - 3, 6, 6)
    return
  }
  // Transform the block's local geometry into world space, then draw normally.
  // (No canvas transform: worldToScreen already applies the viewport, so stacking
  //  a translate would double-apply it.)
  const rot = (ins.rotation * Math.PI) / 180
  const cos = Math.cos(rot)
  const sin = Math.sin(rot)
  const base = def.basePoint
  const toWorld = (p: { x: number; y: number; z?: number }) => {
    // local → relative to base → scale → rotate → translate to insert point
    const lx = (p.x - base.x) * ins.xScale
    const ly = (p.y - base.y) * ins.yScale
    return {
      x: ins.insert.x + lx * cos - ly * sin,
      y: ins.insert.y + lx * sin + ly * cos,
      z: 0,
    }
  }
  for (const e of def.entities) {
    drawEntity(ctx, transformEntity(e, toWorld), blocks, vp, size, selected)
  }
}

/** Apply a point transform to every geometric field of an entity. */
function transformEntity(
  e: Entity,
  f: (p: { x: number; y: number; z?: number }) => { x: number; y: number; z: number },
): Entity {
  const d = e.data as Record<string, unknown>
  const data: Record<string, unknown> = { ...d }
  const P = (k: string) => {
    if (d[k]) data[k] = f(d[k] as never)
  }
  switch (e.type) {
    case 'LINE':
      P('start')
      P('end')
      break
    case 'CIRCLE':
    case 'ARC':
      P('center')
      break
    case 'LWPOLYLINE':
    case 'POLYLINE':
      data.points = (d.points as { x: number; y: number; z?: number }[]).map(f)
      break
    case 'TEXT':
    case 'MTEXT':
    case 'INSERT':
      P('insert')
      break
    case 'POINT':
      P('location')
      break
  }
  return { ...e, data }
}

// ── Cadastral overlay ─────────────────────────────────────────────────────────

function drawCadastralOverlay(
  ctx: CanvasRenderingContext2D,
  model: CadastralModel,
  vp: Viewport,
  size: ScreenSize,
) {
  // Frontages first (lines), then points on top.
  for (const f of Object.values(model.frontages)) {
    const from = model.points[f.fromPointId]
    const to = model.points[f.toPointId]
    if (!from || !to) continue
    const a = worldToScreen(from.coordinates, vp, size)
    const b = worldToScreen(to.coordinates, vp, size)
    ctx.strokeStyle = STATUS_COLORS[f.status]
    ctx.lineWidth = 2
    ctx.setLineDash(f.status === 'cancelled' ? [6, 4] : [])
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
    ctx.setLineDash([])
  }

  for (const p of Object.values(model.points)) {
    const s = worldToScreen(p.coordinates, vp, size)
    const color = STATUS_COLORS[p.status]
    ctx.lineWidth = 2
    if (p.status === 'cancelled') {
      // × marker
      ctx.strokeStyle = color
      ctx.beginPath()
      ctx.moveTo(s.x - 4, s.y - 4)
      ctx.lineTo(s.x + 4, s.y + 4)
      ctx.moveTo(s.x + 4, s.y - 4)
      ctx.lineTo(s.x - 4, s.y + 4)
      ctx.stroke()
    } else {
      // filled (new) / hollow (existing) circle
      ctx.beginPath()
      ctx.arc(s.x, s.y, 4, 0, Math.PI * 2)
      if (p.status === 'new') {
        ctx.fillStyle = color
        ctx.fill()
      } else {
        ctx.strokeStyle = color
        ctx.stroke()
      }
    }
    // Point id label.
    ctx.fillStyle = '#e8e8e8'
    ctx.font = '11px "Heebo", sans-serif'
    ctx.direction = 'rtl'
    ctx.fillText(p.id, s.x + 6, s.y - 6)
  }
}
