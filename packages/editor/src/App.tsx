// SOICAD — app root.
// Hash-based routing between the editor and the backoffice (#/admin).
// Layout "alternative 3": toolbar on top, panels on the sides, canvas in the
// middle, AI drawer pinned to the bottom.

import { useEffect, useState } from 'react'
import { Toolbar } from './components/Toolbar/Toolbar'
import { CanvasView } from './components/Canvas/CanvasView'
import { HierarchyPanel } from './components/HierarchyPanel/HierarchyPanel'
import { PropertiesPanel } from './components/PropertiesPanel/PropertiesPanel'
import { AIDrawer } from './components/AIDrawer/AIDrawer'
import { StatusBar } from './components/StatusBar/StatusBar'
import { BackofficeApp } from './backoffice/BackofficeApp'
import { useDrawingStore } from './store/drawing'
import { useAutosave } from './hooks/useAutosave'

function useHashRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash)
  useEffect(() => {
    const onChange = () => setHash(window.location.hash)
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return hash
}

export default function App() {
  const route = useHashRoute()
  const loading = useDrawingStore((s) => s.loading)
  const loadMessage = useDrawingStore((s) => s.loadMessage)
  const loadError = useDrawingStore((s) => s.loadError)
  useAutosave()

  if (route.startsWith('#/admin')) {
    return <BackofficeApp />
  }

  return (
    <div className="app">
      <Toolbar />
      <div className="app-main">
        <PropertiesPanel />
        <CanvasView />
        <HierarchyPanel />
      </div>
      <StatusBar />
      <AIDrawer />

      {loading && (
        <div className="overlay">
          <div className="overlay-box">
            <div className="spinner" />
            <p>{loadMessage || 'טוען…'}</p>
          </div>
        </div>
      )}
      {loadError && (
        <div className="overlay" onClick={() => useDrawingStore.getState().setLoadError(null)}>
          <div className="overlay-box error">
            <p>אירעה שגיאה:</p>
            <p className="error-text">{loadError}</p>
            <button className="tbtn">סגור</button>
          </div>
        </div>
      )}
    </div>
  )
}
