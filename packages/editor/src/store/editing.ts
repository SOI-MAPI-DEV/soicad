// SOICAD — editing model: user-created/modified entities + an undo/redo command
// stack. The original DXF entities (drawing.entities) stay immutable; everything
// the user draws or changes lives here as "edited entities", keyed by handle.
//
// Handles for new entities use an "E"-prefix so they never collide with DXF
// handles from the parsed file.

import type { Entity, EntityData } from '../engine/types'

let handleСounterSeed = 1
export function newEntityHandle(): string {
  // "E" + incrementing hex; distinct from DXF file handles.
  return `E${(handleСounterSeed++).toString(16).toUpperCase().padStart(5, '0')}`
}

/**
 * A reversible edit. `apply` mutates the edited-entities map forward; `invert`
 * returns the command that undoes it. Keeping both on the command makes the
 * undo/redo stack trivial and keeps all edit logic in one place.
 */
export interface Command {
  label: string
  apply: (map: EditedMap) => EditedMap
  invert: () => Command
}

/** Edited entities, keyed by handle. A value of `null` means "deleted" — used to
 *  hide an original DXF entity without mutating the parsed drawing. */
export type EditedMap = Record<string, Entity | null>

// ── command constructors ──────────────────────────────────────────────────────

export function addEntityCmd(entity: Entity): Command {
  return {
    label: `הוספת ${entity.type}`,
    apply: (map) => ({ ...map, [entity.handle]: entity }),
    invert: () => removeEntityCmd(entity),
  }
}

export function removeEntityCmd(entity: Entity): Command {
  return {
    label: `מחיקת ${entity.type}`,
    // Tombstone: null hides it (works for both new and original entities).
    apply: (map) => ({ ...map, [entity.handle]: null }),
    invert: () => addEntityCmd(entity),
  }
}

export function updateEntityCmd(before: Entity, after: Entity): Command {
  return {
    label: `שינוי ${after.type}`,
    apply: (map) => ({ ...map, [after.handle]: after }),
    invert: () => updateEntityCmd(after, before),
  }
}

/** Move a set of entities by (dx, dy) in world units. */
export function moveEntitiesCmd(entities: Entity[], dx: number, dy: number): Command {
  const moved = entities.map((e) => translateEntity(e, dx, dy))
  return {
    label: `הזזת ${entities.length} ישויות`,
    apply: (map) => {
      const next = { ...map }
      for (const e of moved) next[e.handle] = e
      return next
    },
    invert: () => moveEntitiesCmd(moved, -dx, -dy),
  }
}

// ── geometry transform (used by move, and later copy/mirror/etc.) ─────────────

export function translateEntity(e: Entity, dx: number, dy: number): Entity {
  const d = e.data as Record<string, unknown>
  const shiftPt = (p: { x: number; y: number; z?: number }) => ({
    x: p.x + dx,
    y: p.y + dy,
    z: p.z ?? 0,
  })
  const data: EntityData = { ...d }

  switch (e.type) {
    case 'LINE':
      Object.assign(data, {
        start: shiftPt(d.start as never),
        end: shiftPt(d.end as never),
      })
      break
    case 'CIRCLE':
    case 'ARC':
      Object.assign(data, { center: shiftPt(d.center as never) })
      break
    case 'LWPOLYLINE':
    case 'POLYLINE':
      Object.assign(data, {
        points: (d.points as { x: number; y: number; z?: number }[]).map(shiftPt),
      })
      break
    case 'TEXT':
    case 'MTEXT':
    case 'INSERT':
      Object.assign(data, { insert: shiftPt(d.insert as never) })
      break
    case 'POINT':
      Object.assign(data, { location: shiftPt(d.location as never) })
      break
  }
  return { ...e, data }
}
