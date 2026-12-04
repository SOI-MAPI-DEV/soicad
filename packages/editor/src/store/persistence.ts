// SOICAD — local-first persistence (IndexedDB via Dexie).
// Autosaves the current drawing + edits so work survives a reload. The schema
// mirrors docs/architecture.md. Sync to the GCP backend is a later step; this is
// the offline, on-device layer.

import Dexie, { type Table } from 'dexie'
import type { DrawingData, Entity, CadastralModel } from '../engine/types'

export interface SavedDrawing {
  id: string // slug of the file name (one autosave slot per file for the POC)
  name: string
  modified: number
  drawing: DrawingData | null
  editedEntities: Record<string, Entity | null>
  cadastral: CadastralModel
}

class SoicadDb extends Dexie {
  drawings!: Table<SavedDrawing, string>

  constructor() {
    super('soicad-editor')
    this.version(1).stores({
      // Primary key `id`; index `modified` for "recent" listings later.
      drawings: 'id, modified',
    })
  }
}

export const db = new SoicadDb()

export function slugFor(name: string | null): string {
  return (name ?? 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-')
}

/** Persist one drawing's state. Fails soft — autosave must never break editing. */
export async function saveDrawing(record: SavedDrawing): Promise<void> {
  try {
    await db.drawings.put(record)
  } catch (err) {
    console.warn('autosave failed', err)
  }
}

export async function loadDrawing(id: string): Promise<SavedDrawing | undefined> {
  try {
    return await db.drawings.get(id)
  } catch {
    return undefined
  }
}

export async function listDrawings(): Promise<SavedDrawing[]> {
  try {
    return await db.drawings.orderBy('modified').reverse().toArray()
  } catch {
    return []
  }
}
