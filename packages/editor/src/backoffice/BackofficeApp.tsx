// SOICAD — backoffice shell (route #/admin).
// Tabbed admin for fonts, blocks, templates, menu editing, and AI settings.

import { useState } from 'react'
import { FontsManager } from './FontsManager'
import { BlocksLibrary } from './BlocksLibrary'
import { TemplatesManager } from './TemplatesManager'
import { MenuEditor } from './MenuEditor'
import { AISettings } from './AISettings'

type AdminTab = 'fonts' | 'blocks' | 'templates' | 'menu' | 'ai'

const TABS: { id: AdminTab; label: string }[] = [
  { id: 'blocks', label: 'בלוקים מובנים' },
  { id: 'templates', label: 'תבניות מפות' },
  { id: 'fonts', label: 'פונטים' },
  { id: 'menu', label: 'עריכת תפריטים' },
  { id: 'ai', label: 'הגדרות AI' },
]

export function BackofficeApp() {
  const [tab, setTab] = useState<AdminTab>('blocks')

  return (
    <div className="backoffice">
      <header className="backoffice-header">
        <a className="tbtn" href="#/">
          ← חזרה לעורך
        </a>
        <h1>SOICAD — ניהול מערכת</h1>
      </header>
      <nav className="backoffice-nav">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'active' : ''}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
      <main className="backoffice-main">
        {tab === 'fonts' && <FontsManager />}
        {tab === 'blocks' && <BlocksLibrary />}
        {tab === 'templates' && <TemplatesManager />}
        {tab === 'menu' && <MenuEditor />}
        {tab === 'ai' && <AISettings />}
      </main>
    </div>
  )
}
