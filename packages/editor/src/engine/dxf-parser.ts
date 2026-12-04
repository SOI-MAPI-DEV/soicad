// SOICAD — DXF parser facade.
// Wraps the Pyodide worker in a promise-based API and handles DWG → DXF
// conversion (via the backend) transparently before parsing.

import type { DrawingData } from './types'

type ProgressCb = (message: string) => void

interface PendingRequest {
  resolve: (value: unknown) => void
  reject: (err: Error) => void
  onProgress?: ProgressCb
}

export class DxfEngine {
  private worker: Worker
  private pending = new Map<number, PendingRequest>()
  private nextId = 1
  private ready = false

  constructor() {
    // Vite bundles the worker; `new URL(..., import.meta.url)` is the supported
    // pattern. Classic (non-module) worker so Pyodide's importScripts loader works.
    this.worker = new Worker(new URL('./pyodide-worker.ts', import.meta.url), {
      type: 'classic',
    })
    this.worker.onmessage = (ev: MessageEvent) => this.handleMessage(ev.data)
    this.worker.onerror = (ev) => {
      // Fail every in-flight request if the worker itself crashes.
      for (const [, p] of this.pending) p.reject(new Error(ev.message || 'Worker error'))
      this.pending.clear()
    }
  }

  private handleMessage(msg: {
    id: number
    type: string
    payload?: string
    message?: string
  }) {
    const p = this.pending.get(msg.id)
    if (!p) return
    switch (msg.type) {
      case 'progress':
        p.onProgress?.(msg.message ?? '')
        break
      case 'ready':
        this.ready = true
        this.pending.delete(msg.id)
        p.resolve(undefined)
        break
      case 'result':
        this.pending.delete(msg.id)
        p.resolve(msg.payload)
        break
      case 'error':
        this.pending.delete(msg.id)
        p.reject(new Error(msg.message ?? 'Unknown worker error'))
        break
    }
  }

  private send<T>(
    type: string,
    payload: unknown,
    onProgress?: ProgressCb,
  ): Promise<T> {
    const id = this.nextId++
    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: resolve as (v: unknown) => void,
        reject,
        onProgress,
      })
      this.worker.postMessage({ id, type, payload })
    })
  }

  /** Warm up the WASM runtime (loads Pyodide + ezdxf). Safe to call repeatedly. */
  async init(onProgress?: ProgressCb): Promise<void> {
    if (this.ready) return
    await this.send('init', undefined, onProgress)
  }

  /**
   * Parse a CAD file into DrawingData.
   * Accepts both DXF and DWG; DWG is converted to DXF via the backend first,
   * transparently to the caller.
   */
  async parseFile(file: File, onProgress?: ProgressCb): Promise<DrawingData> {
    const isDwg = file.name.toLowerCase().endsWith('.dwg')
    let dxfBytes: Uint8Array

    if (isDwg) {
      onProgress?.('ממיר DWG ל-DXF…')
      dxfBytes = await this.convertDwg(file)
    } else {
      dxfBytes = new Uint8Array(await file.arrayBuffer())
    }

    const json = await this.send<string>('parse', dxfBytes, onProgress)
    const data = JSON.parse(json) as DrawingData
    data.sourceFormat = isDwg ? 'dwg' : 'dxf'
    return data
  }

  /** Parse raw DXF text (e.g. a bundled template) without going through a File. */
  async parseDxfText(dxf: string, onProgress?: ProgressCb): Promise<DrawingData> {
    const bytes = new TextEncoder().encode(dxf)
    const json = await this.send<string>('parse', bytes, onProgress)
    return JSON.parse(json) as DrawingData
  }

  /** Send a DWG to the backend for ODA conversion; returns DXF bytes. */
  private async convertDwg(file: File): Promise<Uint8Array> {
    const form = new FormData()
    form.append('file', file)
    const resp = await fetch('/api/convert', { method: 'POST', body: form })
    if (!resp.ok) {
      const text = await resp.text().catch(() => '')
      throw new Error(`המרת DWG נכשלה (${resp.status}). ${text}`)
    }
    return new Uint8Array(await resp.arrayBuffer())
  }

  dispose() {
    this.worker.terminate()
    this.pending.clear()
  }
}

// Singleton — one WASM runtime per tab is plenty and loading it is expensive.
let engine: DxfEngine | null = null
export function getEngine(): DxfEngine {
  if (!engine) engine = new DxfEngine()
  return engine
}
