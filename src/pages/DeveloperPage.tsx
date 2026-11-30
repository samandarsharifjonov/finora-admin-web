import React, { useMemo, useState } from 'react'
import {
  Terminal,
  Activity,
  Wifi,
  WifiOff,
  RefreshCw,
  Trash2,
  Copy,
  Check,
  Search,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  Play,
} from 'lucide-react'
import {
  useDevMonitor,
  clearApiLogs,
  clearWsEvents,
  MAX_API_LOGS,
  type ApiRequestLog,
  type DevWsStatus,
  type WsEventLog,
} from '../lib/devMonitor'
import { apiRequest, getBaseApiUrl } from '../lib/api'
import { useSupportSocket } from '../hooks/useSupportSocket'
import { cn } from '../lib/utils'

type DevTab = 'network' | 'websocket'
type StatusFilter = 'all' | 'ok' | 'error'
type MethodFilter = 'ALL' | 'GET' | 'POST' | 'PUT' | 'DELETE'
type WsDirFilter = 'all' | 'in' | 'out' | 'system'

function formatTimeWithMs(iso: string | null): string {
  if (!iso) return '—'
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  const hh = String(d.getHours()).padStart(2, '0')
  const mm = String(d.getMinutes()).padStart(2, '0')
  const ss = String(d.getSeconds()).padStart(2, '0')
  const ms = String(d.getMilliseconds()).padStart(3, '0')
  return `${hh}:${mm}:${ss}.${ms}`
}

function getMethodBadgeClass(method: string): string {
  switch (method.toUpperCase()) {
    case 'GET':
      return 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60'
    case 'POST':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60'
    case 'PUT':
    case 'PATCH':
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60'
    case 'DELETE':
      return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60'
    default:
      return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-dark-cardSecondary dark:text-slate-300 dark:border-dark-border'
  }
}

function getHttpStatusBadgeClass(status: number | null, ok: boolean): string {
  if (status === null || !ok) {
    if (status !== null && status >= 400 && status < 500) {
      return 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60'
    }
    return 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60'
  }
  return 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60'
}

function getWsStatusMeta(status: DevWsStatus) {
  switch (status) {
    case 'connected':
      return {
        label: 'Connected',
        badge: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/60',
        dot: 'bg-emerald-500 animate-pulse',
      }
    case 'reconnecting':
      return {
        label: 'Reconnecting',
        badge: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/60',
        dot: 'bg-amber-500 animate-pulse',
      }
    case 'connecting':
      return {
        label: 'Connecting',
        badge: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-900/60',
        dot: 'bg-sky-500 animate-pulse',
      }
    case 'error':
      return {
        label: 'Error',
        badge: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/60',
        dot: 'bg-rose-500',
      }
    case 'closed':
    default:
      return {
        label: 'Closed',
        badge: 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-dark-cardSecondary dark:text-slate-300 dark:border-dark-border',
        dot: 'bg-slate-400',
      }
  }
}

function formatJson(val: unknown): string {
  if (val === undefined) return '—'
  if (typeof val === 'string') return val
  try {
    return JSON.stringify(val, null, 2)
  } catch {
    return String(val)
  }
}

export const DeveloperPage: React.FC = () => {
  const { apiLogs, ws } = useDevMonitor()
  // Mount live support WS monitor so Super Admin can inspect live status, ping/pong & events directly on this page
  const { sendPing, reconnect } = useSupportSocket()

  const [activeTab, setActiveTab] = useState<DevTab>('network')
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [methodFilter, setMethodFilter] = useState<MethodFilter>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [runningTest, setRunningTest] = useState(false)
  const [wsDirFilter, setWsDirFilter] = useState<WsDirFilter>('all')

  const apiStats = useMemo(() => {
    const total = apiLogs.length
    const errors = apiLogs.filter(l => !l.ok || l.status === null).length
    const successes = total - errors
    const avgMs = total > 0 ? Math.round(apiLogs.reduce((acc, l) => acc + l.durationMs, 0) / total) : 0
    const maxMs = total > 0 ? Math.max(...apiLogs.map(l => l.durationMs)) : 0
    return { total, successes, errors, avgMs, maxMs }
  }, [apiLogs])

  const filteredLogs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return apiLogs.filter(log => {
      if (statusFilter === 'ok' && (!log.ok || log.status === null)) return false
      if (statusFilter === 'error' && log.ok && log.status !== null) return false
      if (methodFilter !== 'ALL' && log.method !== methodFilter) return false
      if (q) {
        const matchEndpoint = log.endpoint.toLowerCase().includes(q) || log.url.toLowerCase().includes(q)
        const matchErr = (log.errorMessage || '').toLowerCase().includes(q)
        const matchStatus = log.status !== null && String(log.status).includes(q)
        if (!matchEndpoint && !matchErr && !matchStatus) return false
      }
      return true
    })
  }, [apiLogs, statusFilter, methodFilter, searchQuery])

  const selectedLog: ApiRequestLog | null = useMemo(() => {
    if (filteredLogs.length === 0) return null
    return filteredLogs.find(l => l.id === selectedLogId) || filteredLogs[0]
  }, [filteredLogs, selectedLogId])

  const filteredWsEvents = useMemo(() => {
    if (wsDirFilter === 'all') return ws.events
    return ws.events.filter(ev => ev.direction === wsDirFilter)
  }, [ws.events, wsDirFilter])

  const wsStatusMeta = getWsStatusMeta(ws.status)

  const handleCopyJson = async (key: string, data: unknown) => {
    try {
      await navigator.clipboard.writeText(formatJson(data))
      setCopiedId(key)
      setTimeout(() => setCopiedId(prev => (prev === key ? null : prev)), 1500)
    } catch {
      // ignore clipboard errors
    }
  }

  const handleRunHealthCheck = async () => {
    setRunningTest(true)
    try {
      await apiRequest('/auth/me')
    } catch {
      // Error is automatically captured in apiLogs
    } finally {
      setRunningTest(false)
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-finora-400 dark:bg-finora-500/15 dark:text-finora-400">
              <Terminal className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
                  Dasturchi rejimi
                </h1>
                <span className="rounded-full border border-finora-500/30 bg-finora-500/15 px-2.5 py-0.5 text-[10.5px] font-black uppercase tracking-wide text-finora-700 dark:text-finora-400">
                  Super Admin
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 sm:text-sm">
                API so‘rovlari inspektori va WebSocket jonli monitoringi
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="max-w-xs truncate rounded-xl border border-slate-200/90 bg-white px-3 py-1.5 font-mono text-[11px] text-slate-600 dark:border-dark-border dark:bg-dark-card dark:text-slate-300">
            {getBaseApiUrl()}
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-dark-border dark:bg-dark-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Oxirgi API so‘rovlar
            </span>
            <Activity className="h-4 w-4 text-finora-600 dark:text-finora-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
              {apiStats.total}
            </span>
            <span className="text-xs font-medium text-slate-400">/ {MAX_API_LOGS}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Sessiya davomidagi jurnal</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-dark-border dark:bg-dark-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              2xx / Xatoliklar
            </span>
            {apiStats.errors > 0 ? (
              <AlertTriangle className="h-4 w-4 text-rose-500" />
            ) : (
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-black tabular-nums text-emerald-600 dark:text-emerald-400">
              {apiStats.successes}
            </span>
            <span className="text-slate-300 dark:text-slate-600">/</span>
            <span
              className={cn(
                'text-2xl font-black tabular-nums',
                apiStats.errors > 0 ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
              )}
            >
              {apiStats.errors}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Muvaffaqiyatli va xato javoblar</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-dark-border dark:bg-dark-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              O‘rtacha javob vaqti
            </span>
            <Clock className="h-4 w-4 text-indigo-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-black tabular-nums text-slate-900 dark:text-white">
              {apiStats.avgMs}
            </span>
            <span className="text-xs font-bold text-slate-400">ms</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">Maksimal: {apiStats.maxMs} ms</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-dark-border dark:bg-dark-card">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Support WebSocket
            </span>
            {ws.status === 'connected' ? (
              <Wifi className="h-4 w-4 text-emerald-500" />
            ) : (
              <WifiOff className="h-4 w-4 text-slate-400" />
            )}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold',
                wsStatusMeta.badge
              )}
            >
              <span className={cn('h-2 w-2 rounded-full', wsStatusMeta.dot)} />
              {wsStatusMeta.label}
            </span>
          </div>
          <p className="mt-1.5 text-[11px] text-slate-400">
            Ping: {ws.latencyMs !== null ? `${ws.latencyMs} ms` : '—'}
          </p>
        </div>
      </div>

      {/* Tabs Switcher */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-sm dark:border-dark-border dark:bg-dark-card sm:inline-flex">
        <button
          type="button"
          onClick={() => setActiveTab('network')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all',
            activeTab === 'network'
              ? 'bg-finora-500 text-slate-950 shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-dark-cardSecondary'
          )}
        >
          <Activity className="h-4 w-4" />
          <span>Network & API Inspector</span>
          <span className="rounded-md bg-black/10 px-1.5 py-0.5 text-[10px] font-black dark:bg-white/10">
            {apiLogs.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('websocket')}
          className={cn(
            'flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-all',
            activeTab === 'websocket'
              ? 'bg-finora-500 text-slate-950 shadow-sm'
              : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-dark-cardSecondary'
          )}
        >
          <Wifi className="h-4 w-4" />
          <span>WebSocket Monitor</span>
          <span className={cn('h-2 w-2 rounded-full', wsStatusMeta.dot)} />
        </button>
      </div>

      {/* TAB 1: Network & API Inspector */}
      {activeTab === 'network' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm dark:border-dark-border dark:bg-dark-card lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[210px] flex-1 sm:flex-initial">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Endpoint, status yoki xato..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pl-8 pr-3 text-xs text-slate-900 outline-none focus:border-finora-500 focus:bg-white dark:border-dark-border dark:bg-dark-cardSecondary dark:text-white"
                />
              </div>

              <div className="flex rounded-xl border border-slate-200 bg-slate-50/70 p-0.5 dark:border-dark-border dark:bg-dark-cardSecondary">
                {(['all', 'ok', 'error'] as StatusFilter[]).map(sf => (
                  <button
                    key={sf}
                    type="button"
                    onClick={() => setStatusFilter(sf)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-[11px] font-bold transition',
                      statusFilter === sf
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-dark-card dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    )}
                  >
                    {sf === 'all' ? 'Barchasi' : sf === 'ok' ? '2xx' : 'Xatolar'}
                  </button>
                ))}
              </div>

              <div className="flex rounded-xl border border-slate-200 bg-slate-50/70 p-0.5 dark:border-dark-border dark:bg-dark-cardSecondary">
                {(['ALL', 'GET', 'POST', 'PUT', 'DELETE'] as MethodFilter[]).map(mf => (
                  <button
                    key={mf}
                    type="button"
                    onClick={() => setMethodFilter(mf)}
                    className={cn(
                      'rounded-lg px-2 py-1 text-[11px] font-bold transition',
                      methodFilter === mf
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-dark-card dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    )}
                  >
                    {mf}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRunHealthCheck}
                disabled={runningTest}
                className="inline-flex items-center gap-1.5 rounded-xl border border-finora-500/30 bg-finora-500/15 px-3 py-1.5 text-xs font-bold text-finora-800 transition hover:bg-finora-500/25 disabled:opacity-50 dark:text-finora-300"
              >
                <Play className="h-3.5 w-3.5" />
                {runningTest ? 'Yuborilmoqda...' : 'Test so‘rov (/auth/me)'}
              </button>

              <button
                type="button"
                onClick={clearApiLogs}
                disabled={apiLogs.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-dark-border dark:bg-dark-cardSecondary dark:text-slate-300"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Tozalash
              </button>
            </div>
          </div>

          {/* Master-Detail Grid */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Requests List */}
            <div className="lg:col-span-7 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
              <div className="border-b border-slate-100 px-4 py-3 text-xs font-bold text-slate-700 dark:border-dark-border dark:text-slate-200">
                So‘rovlar oqimi ({filteredLogs.length} ta)
              </div>

              {filteredLogs.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
                  <Activity className="h-8 w-8 text-slate-300 dark:text-slate-600" />
                  <p className="mt-3 text-sm font-semibold text-slate-700 dark:text-slate-300">
                    Hozircha mos API so‘rov topilmadi
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Boshqa sahifalarga o‘ting yoki yuqoridagi “Test so‘rov” tugmasini bosing.
                  </p>
                </div>
              ) : (
                <div className="max-h-[560px] divide-y divide-slate-100 overflow-y-auto dark:divide-dark-border/60">
                  {filteredLogs.map(log => {
                    const isSelected = selectedLog?.id === log.id
                    return (
                      <button
                        key={log.id}
                        type="button"
                        onClick={() => setSelectedLogId(log.id)}
                        className={cn(
                          'flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors',
                          isSelected
                            ? 'bg-finora-500/10 dark:bg-finora-500/15'
                            : 'hover:bg-slate-50/80 dark:hover:bg-dark-cardSecondary/40'
                        )}
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-2.5">
                          <span
                            className={cn(
                              'shrink-0 rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black',
                              getMethodBadgeClass(log.method)
                            )}
                          >
                            {log.method}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-white">
                              {log.endpoint}
                            </div>
                            {log.errorMessage && (
                              <div className="truncate text-[11px] text-rose-600 dark:text-rose-400">
                                {log.errorMessage}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <span
                            className={cn(
                              'rounded-md border px-1.5 py-0.5 font-mono text-[10.5px] font-bold tabular-nums',
                              getHttpStatusBadgeClass(log.status, log.ok)
                            )}
                          >
                            {log.status ?? 'ERR'}
                          </span>
                          <span className="w-14 text-right font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                            {log.durationMs}ms
                          </span>
                          <span className="hidden font-mono text-[10.5px] tabular-nums text-slate-400 sm:inline">
                            {formatTimeWithMs(log.timestamp)}
                          </span>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* Right: JSON Payload Inspector */}
            <div className="lg:col-span-5 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
              <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3 dark:border-dark-border">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Response & Request Tafsiloti
                </span>
                {selectedLog && (
                  <button
                    type="button"
                    onClick={() => handleCopyJson(`resp-${selectedLog.id}`, selectedLog.responseBody)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 dark:border-dark-border dark:text-slate-300 dark:hover:bg-dark-cardSecondary"
                  >
                    {copiedId === `resp-${selectedLog.id}` ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-500" />
                        Nusxalandi
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        JSON nusxalash
                      </>
                    )}
                  </button>
                )}
              </div>

              {!selectedLog ? (
                <div className="px-4 py-16 text-center text-xs text-slate-400">
                  Tafsilotni ko‘rish uchun chap ro‘yxatdan birorta so‘rovni tanlang.
                </div>
              ) : (
                <div className="max-h-[560px] space-y-4 overflow-y-auto p-4 text-xs">
                  <div className="space-y-1.5 rounded-xl border border-slate-200/70 bg-slate-50/70 p-3 dark:border-dark-border dark:bg-dark-cardSecondary/50">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-black',
                          getMethodBadgeClass(selectedLog.method)
                        )}
                      >
                        {selectedLog.method}
                      </span>
                      <span
                        className={cn(
                          'rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-bold',
                          getHttpStatusBadgeClass(selectedLog.status, selectedLog.ok)
                        )}
                      >
                        Status: {selectedLog.status ?? 'Network Error'}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500">
                        {selectedLog.durationMs} ms
                      </span>
                    </div>
                    <div className="break-all font-mono text-[11px] text-slate-700 dark:text-slate-300">
                      {selectedLog.url}
                    </div>
                    <div className="text-[10.5px] text-slate-400">
                      Vaqt: {formatTimeWithMs(selectedLog.timestamp)}
                    </div>
                  </div>

                  {selectedLog.requestBody !== undefined && (
                    <div>
                      <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                        Request Body
                      </div>
                      <pre className="max-h-40 overflow-auto rounded-xl border border-slate-200/70 bg-slate-950 p-3 font-mono text-[11px] text-slate-100 dark:border-dark-border">
                        {formatJson(selectedLog.requestBody)}
                      </pre>
                    </div>
                  )}

                  <div>
                    <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      JSON Response
                    </div>
                    <pre className="max-h-72 overflow-auto rounded-xl border border-slate-200/70 bg-slate-950 p-3 font-mono text-[11px] text-emerald-300 dark:border-dark-border">
                      {formatJson(selectedLog.responseBody ?? selectedLog.errorMessage)}
                    </pre>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: WebSocket Monitor */}
      {activeTab === 'websocket' && (
        <div className="space-y-4">
          {/* Connection Status Panel */}
          <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm dark:border-dark-border dark:bg-dark-card">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    useSupportSocket Jonli Holati
                  </h2>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-bold',
                      wsStatusMeta.badge
                    )}
                  >
                    <span className={cn('h-2 w-2 rounded-full', wsStatusMeta.dot)} />
                    {wsStatusMeta.label}
                  </span>
                </div>
                <p className="break-all font-mono text-[11px] text-slate-500 dark:text-slate-400">
                  {ws.url || 'Ulanish manzili yo‘q'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={sendPing}
                  disabled={ws.status !== 'connected'}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-finora-500/30 bg-finora-500/15 px-3 py-1.5 text-xs font-bold text-finora-800 transition hover:bg-finora-500/25 disabled:opacity-40 dark:text-finora-300"
                >
                  <Send className="h-3.5 w-3.5" />
                  Ping yuborish
                </button>
                <button
                  type="button"
                  onClick={reconnect}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-dark-border dark:bg-dark-cardSecondary dark:text-slate-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Qayta ulanish
                </button>
                <button
                  type="button"
                  onClick={clearWsEvents}
                  disabled={ws.events.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-40 dark:border-dark-border dark:bg-dark-cardSecondary dark:text-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Tozalash
                </button>
              </div>
            </div>

            {/* Connection Metrics Grid */}
            <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 dark:border-dark-border sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Ulangan vaqt</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                  {formatTimeWithMs(ws.connectedAt)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Oxirgi Ping</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                  {formatTimeWithMs(ws.lastPingAt)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Oxirgi Pong</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                  {formatTimeWithMs(ws.lastPongAt)}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Ping kechikishi</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  {ws.latencyMs !== null ? `${ws.latencyMs} ms` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Reconnect urinishlar</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                  {ws.reconnectAttempts}
                </div>
              </div>
              <div>
                <div className="text-[10.5px] font-semibold text-slate-400">Oxirgi event</div>
                <div className="mt-0.5 font-mono text-xs font-bold text-slate-800 dark:text-slate-200">
                  {formatTimeWithMs(ws.lastEventAt)}
                </div>
              </div>
            </div>

            {ws.lastError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                Oxirgi xatolik: {ws.lastError}
              </div>
            )}
          </div>

          {/* Events Stream */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-dark-border dark:bg-dark-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3 dark:border-dark-border">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Kelgan va ketgan eventlar ({filteredWsEvents.length} ta)
              </span>

              <div className="flex rounded-xl border border-slate-200 bg-slate-50/70 p-0.5 dark:border-dark-border dark:bg-dark-cardSecondary">
                {(['all', 'in', 'out', 'system'] as WsDirFilter[]).map(df => (
                  <button
                    key={df}
                    type="button"
                    onClick={() => setWsDirFilter(df)}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-[11px] font-bold transition',
                      wsDirFilter === df
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-dark-card dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400'
                    )}
                  >
                    {df === 'all' ? 'Barchasi' : df === 'in' ? 'Kelgan' : df === 'out' ? 'Ketgan' : 'Tizim'}
                  </button>
                ))}
              </div>
            </div>

            {filteredWsEvents.length === 0 ? (
              <div className="px-6 py-14 text-center text-xs text-slate-400">
                Hozircha WebSocket eventlari qayd etilmagan.
              </div>
            ) : (
              <div className="max-h-[480px] divide-y divide-slate-100 overflow-y-auto dark:divide-dark-border/60">
                {filteredWsEvents.map((ev: WsEventLog) => (
                  <div key={ev.id} className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {ev.direction === 'in' ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 font-mono text-[10px] font-black text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300">
                            <ArrowDownLeft className="h-3 w-3" /> IN
                          </span>
                        ) : ev.direction === 'out' ? (
                          <span className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-1.5 py-0.5 font-mono text-[10px] font-black text-sky-700 dark:border-sky-900/60 dark:bg-sky-950/50 dark:text-sky-300">
                            <ArrowUpRight className="h-3 w-3" /> OUT
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-700 dark:border-dark-border dark:bg-dark-cardSecondary dark:text-slate-300">
                            <Info className="h-3 w-3" /> SYS
                          </span>
                        )}
                        <span className="font-mono font-bold text-slate-900 dark:text-white">
                          {ev.eventType}
                        </span>
                      </div>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {formatTimeWithMs(ev.timestamp)}
                      </span>
                    </div>

                    {ev.payload !== undefined && (
                      <pre className="mt-2 max-h-36 overflow-auto rounded-xl bg-slate-950 p-2.5 font-mono text-[11px] text-slate-200">
                        {formatJson(ev.payload)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
