import { useSyncExternalStore } from 'react'

export const MAX_API_LOGS = 50
export const MAX_WS_EVENTS = 100

export type DevWsStatus = 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'error'

export interface ApiRequestLog {
  id: string
  method: string
  endpoint: string
  url: string
  status: number | null
  ok: boolean
  durationMs: number
  timestamp: string
  requestBody?: unknown
  responseBody?: unknown
  errorMessage?: string
  isRetry?: boolean
}

export interface WsEventLog {
  id: string
  direction: 'in' | 'out' | 'system'
  eventType: string
  payload?: unknown
  timestamp: string
}

export interface WsMonitorState {
  status: DevWsStatus
  url: string | null
  connectedAt: string | null
  lastPingAt: string | null
  lastPongAt: string | null
  lastEventAt: string | null
  latencyMs: number | null
  reconnectAttempts: number
  lastError: string | null
  events: WsEventLog[]
}

export interface DevMonitorSnapshot {
  apiLogs: ApiRequestLog[]
  ws: WsMonitorState
}

const SENSITIVE_KEYS = new Set([
  'password',
  'current_password',
  'new_password',
  'confirm_password',
  'token',
  'access_token',
  'refresh_token',
  'otp_code',
  'otp',
  'secret',
  'authorization',
])

function redactSensitive(value: unknown, depth = 0): unknown {
  if (depth > 5 || value === null || value === undefined) return value
  if (Array.isArray(value)) {
    return value.slice(0, 50).map(item => redactSensitive(item, depth + 1))
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {}
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(key.toLowerCase())) {
        out[key] = typeof val === 'string' && val.length > 0 ? '***' : val
      } else {
        out[key] = redactSensitive(val, depth + 1)
      }
    }
    return out
  }
  return value
}

export function sanitizeUrlForDisplay(rawUrl: string): string {
  return rawUrl.replace(/([?&]token=)[^&]+/gi, '$1***')
}

export function safeParseRequestBody(body: BodyInit | null | undefined): unknown {
  if (!body) return undefined
  if (typeof FormData !== 'undefined' && body instanceof FormData) {
    const entries: Record<string, string> = {}
    body.forEach((v, k) => {
      entries[k] = v instanceof File ? `[File: ${v.name} (${v.size} B)]` : String(v)
    })
    return entries
  }
  if (typeof body === 'string') {
    try {
      return redactSensitive(JSON.parse(body))
    } catch {
      return body.length > 500 ? `${body.slice(0, 500)}...` : body
    }
  }
  return '[Binary / Stream Body]'
}

let snapshot: DevMonitorSnapshot = {
  apiLogs: [],
  ws: {
    status: 'closed',
    url: null,
    connectedAt: null,
    lastPingAt: null,
    lastPongAt: null,
    lastEventAt: null,
    latencyMs: null,
    reconnectAttempts: 0,
    lastError: null,
    events: [],
  },
}

const listeners = new Set<() => void>()

function emitChange() {
  listeners.forEach(listener => listener())
}

function nextId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
}

export function recordApiLog(entry: Omit<ApiRequestLog, 'id' | 'timestamp'>): void {
  const item: ApiRequestLog = {
    ...entry,
    id: nextId('api'),
    timestamp: new Date().toISOString(),
    url: sanitizeUrlForDisplay(entry.url),
    responseBody: redactSensitive(entry.responseBody),
  }

  snapshot = {
    ...snapshot,
    apiLogs: [item, ...snapshot.apiLogs].slice(0, MAX_API_LOGS),
  }
  emitChange()
}

export function clearApiLogs(): void {
  snapshot = {
    ...snapshot,
    apiLogs: [],
  }
  emitChange()
}

export function updateWsMonitorState(patch: Partial<Omit<WsMonitorState, 'events'>>): void {
  snapshot = {
    ...snapshot,
    ws: {
      ...snapshot.ws,
      ...patch,
      url: patch.url !== undefined ? (patch.url ? sanitizeUrlForDisplay(patch.url) : null) : snapshot.ws.url,
    },
  }
  emitChange()
}

export function recordWsEvent(
  direction: WsEventLog['direction'],
  eventType: string,
  payload?: unknown
): void {
  const nowIso = new Date().toISOString()
  const item: WsEventLog = {
    id: nextId('ws'),
    direction,
    eventType,
    payload: redactSensitive(payload),
    timestamp: nowIso,
  }

  snapshot = {
    ...snapshot,
    ws: {
      ...snapshot.ws,
      lastEventAt: nowIso,
      events: [item, ...snapshot.ws.events].slice(0, MAX_WS_EVENTS),
    },
  }
  emitChange()
}

export function clearWsEvents(): void {
  snapshot = {
    ...snapshot,
    ws: {
      ...snapshot.ws,
      events: [],
    },
  }
  emitChange()
}

export function resetDevMonitor(): void {
  snapshot = {
    apiLogs: [],
    ws: {
      status: 'closed',
      url: null,
      connectedAt: null,
      lastPingAt: null,
      lastPongAt: null,
      lastEventAt: null,
      latencyMs: null,
      reconnectAttempts: 0,
      lastError: null,
      events: [],
    },
  }
  emitChange()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): DevMonitorSnapshot {
  return snapshot
}

export function useDevMonitor(): DevMonitorSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
}
