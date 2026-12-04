// SOICAD — interaction overlay.
// Draws the live preview of the tool currently being used (rubber-band line,
// forming polyline, circle radius, etc.) and the snap marker. Kept separate from
// the main renderer so it can repaint cheaply on every mouse move.

import type { Point2D } from '../../engine/types'
import type { Viewport } from '../../store/drawing'
import { worldToScreen, type ScreenSize } from './viewport'
import type { Preview } from './interactions'
import type { SnapResult } from './snap'
import { arcFrom3Points, polygonArea } from './interactions'

interface OverlayState {
  viewport: Viewport
  size: ScreenSize
  preview: Preview | null
  snap: SnapResult | null
}

const PREVIEW_COLOR = '#ffd23b'

export function renderOverlay(ctx: CanvasRenderingContext2D, state: OverlayState) {
  const { viewport: vp, size, preview, snap } = state

  if (preview) drawPreview(ctx, preview, vp, size)
  if (snap && snap.kind !== 'none') drawSnapMarker(ctx, snap.point, snap.kind, vp, size)
}

function s(p: Point2D, vp: Viewport, size: ScreenSize) {
  return worldToScreen(p, vp, size)
}

function drawPreview(ctx: CanvasRenderingContext2D, preview: Preview, vp: Viewport, size: ScreenSize) {
  const { tool, points, cursor } = preview
  const pts = cursor ? [...points, cursor] : points
  if (pts.length === 0) return

  ctx.save()
  ctx.strokeStyle = PREVIEW_COLOR
  ctx.fillStyle = 'rgba(255, 210, 59, 0.12)'
  ctx.lineWidth = 1.5
  ctx.setLineDash([5, 4])

  switch (tool) {
    case 'line':
    case 'distance':
    case 'polyline': {
      ctx.beginPath()
      pts.forEach((p, i) => {
        const sp = s(p, vp, size)
        if (i === 0) ctx.moveTo(sp.x, sp.y)
        else ctx.lineTo(sp.x, sp.y)
      })
      ctx.stroke()
      if (tool === 'distance' && pts.length >= 2) {
        const d = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y)
        labelAt(ctx, s(pts[1], vp, size), `${d.toFixed(2)} מ'`)
      }
      break
    }
    case 'rectangle': {
      if (pts.length < 2) break
      const [a, b] = [pts[0], pts[pts.length - 1]]
      const p1 = s(a, vp, size)
      const p2 = s(b, vp, size)
      ctx.strokeRect(Math.min(p1.x, p2.x), Math.min(p1.y, p2.y), Math.abs(p2.x - p1.x), Math.abs(p2.y - p1.y))
      break
    }
    case 'circle': {
      if (pts.length < 2) break
      const c = s(pts[0], vp, size)
      const r = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y) * vp.scale
      ctx.beginPath()
      ctx.arc(c.x, c.y, r, 0, Math.PI * 2)
      ctx.stroke()
      break
    }
    case 'arc': {
      if (pts.length < 2) {
        // just a line hint between first two
        const sp0 = s(pts[0], vp, size)
        ctx.beginPath()
        ctx.moveTo(sp0.x, sp0.y)
        const sp1 = s(pts[pts.length - 1], vp, size)
        ctx.lineTo(sp1.x, sp1.y)
        ctx.stroke()
        break
      }
      if (pts.length >= 3) {
        const arc = arcFrom3Points(pts[0], pts[1], pts[2])
        if (arc) {
          const c = s(arc.center, vp, size)
          ctx.beginPath()
          ctx.arc(
            c.x,
            c.y,
            arc.radius * vp.scale,
            (-arc.endAngle * Math.PI) / 180,
            (-arc.startAngle * Math.PI) / 180,
          )
          ctx.stroke()
        }
      }
      break
    }
    case 'area': {
      if (pts.length < 2) break
      ctx.beginPath()
      pts.forEach((p, i) => {
        const sp = s(p, vp, size)
        if (i === 0) ctx.moveTo(sp.x, sp.y)
        else ctx.lineTo(sp.x, sp.y)
      })
      ctx.closePath()
      ctx.fill()
      ctx.stroke()
      if (pts.length >= 3) {
        const centroid = pts.reduce((acc, p) => ({ x: acc.x + p.x, y: acc.y + p.y }), { x: 0, y: 0 })
        centroid.x /= pts.length
        centroid.y /= pts.length
        labelAt(ctx, s(centroid, vp, size), `${polygonArea(pts).toFixed(1)} מ"ר`)
      }
      break
    }
    case 'angle': {
      ctx.beginPath()
      pts.forEach((p, i) => {
        const sp = s(p, vp, size)
        if (i === 0) ctx.moveTo(sp.x, sp.y)
        else ctx.lineTo(sp.x, sp.y)
      })
      ctx.stroke()
      break
    }
    default:
      break
  }

  // Vertex dots.
  ctx.setLineDash([])
  ctx.fillStyle = PREVIEW_COLOR
  for (const p of points) {
    const sp = s(p, vp, size)
    ctx.beginPath()
    ctx.arc(sp.x, sp.y, 3, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function labelAt(ctx: CanvasRenderingContext2D, pos: Point2D, text: string) {
  ctx.save()
  ctx.setLineDash([])
  ctx.font = '12px "Heebo", sans-serif'
  ctx.direction = 'rtl'
  const pad = 4
  const w = ctx.measureText(text).width + pad * 2
  ctx.fillStyle = 'rgba(0,0,0,0.7)'
  ctx.fillRect(pos.x + 8, pos.y - 20, w, 18)
  ctx.fillStyle = '#ffd23b'
  ctx.fillText(text, pos.x + 8 + pad, pos.y - 7)
  ctx.restore()
}

const SNAP_LABELS: Record<string, string> = {
  endpoint: 'קצה',
  midpoint: 'אמצע',
  center: 'מרכז',
}

function drawSnapMarker(
  ctx: CanvasRenderingContext2D,
  point: Point2D,
  kind: string,
  vp: Viewport,
  size: ScreenSize,
) {
  const p = s(point, vp, size)
  ctx.save()
  ctx.strokeStyle = '#2ecc71'
  ctx.lineWidth = 1.5
  ctx.setLineDash([])
  if (kind === 'endpoint') {
    ctx.strokeRect(p.x - 5, p.y - 5, 10, 10)
  } else if (kind === 'midpoint') {
    ctx.beginPath()
    ctx.moveTo(p.x, p.y - 6)
    ctx.lineTo(p.x + 6, p.y + 5)
    ctx.lineTo(p.x - 6, p.y + 5)
    ctx.closePath()
    ctx.stroke()
  } else if (kind === 'center') {
    ctx.beginPath()
    ctx.arc(p.x, p.y, 6, 0, Math.PI * 2)
    ctx.stroke()
  }
  // small label
  ctx.font = '10px "Heebo", sans-serif'
  ctx.fillStyle = '#2ecc71'
  ctx.direction = 'rtl'
  ctx.fillText(SNAP_LABELS[kind] ?? '', p.x + 9, p.y - 7)
  ctx.restore()
}
