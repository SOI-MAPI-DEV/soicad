// SOICAD — autosave hook.
// Subscribes to the store and writes a debounced snapshot to IndexedDB whenever
// the drawing, edits, or cadastral model change. Local-first: no network.

import { useEffect, useRef } from 'react'
import { useDrawingStore } from '../store/drawing'
import { saveDrawing, slugFor } from '../store/persistence'

const DEBOUNCE_MS = 800

export function useAutosave() {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    const unsub = useDrawingStore.subscribe((state) => {
      if (!state.drawing && Object.keys(state.editedEntities).length === 0) return
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        void saveDrawing({
          id: slugFor(state.fileName),
          name: state.fileName ?? 'untitled',
          modified: Date.now(),
          drawing: state.drawing,
          editedEntities: state.editedEntities,
          cadastral: state.cadastral,
        })
      }, DEBOUNCE_MS)
    })
    return () => {
      unsub()
      if (timer.current) clearTimeout(timer.current)
    }
  }, [])
}
