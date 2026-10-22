import type { CacheRequest } from '../types'

export const TTL_MS = 5 * 60 * 1000
const WARN_MS = 60 * 1000
const NBSP = ' '
const MAX_REQUESTS = 200

export type Level = 'ok' | 'low' | 'critical' | 'cold'
export type Usage = {
  input_tokens: number
  cache_read_input_tokens?: number | null
  cache_creation_input_tokens?: number | null
}
export type TurnRow = CacheRequest & { requests: number; hitPercent: number }

export const COLORS = { ok: 'green', low: 'yellow', critical: 'red', cold: 'red' } as const
export const ICONS = { ok: '⚡', low: '⏳', critical: '🔥', cold: '🧊' } as const

// 12300 → "12.3k"
export const formatTokens = (n: number): string => {
  const trim = (x: number) => x.toFixed(1).replace(/\.0$/, '')
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${trim(n / 1000)}k`
  return `${trim(n / 1_000_000)}M`
}

// 75000 → "01:15"
export const formatClock = (ms: number): string => {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const mm = String(Math.floor(total / 60)).padStart(2, '0')
  const ss = String(total % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export const EMPTY = { read: 0, write: 0, fresh: 0 }

export const toRequest = (turnId: string, usage: Usage): CacheRequest => ({
  turnId,
  read: usage.cache_read_input_tokens ?? 0,
  write: usage.cache_creation_input_tokens ?? 0,
  fresh: usage.input_tokens,
})

export const addRequest = (list: CacheRequest[], request: CacheRequest): CacheRequest[] =>
  [...list, request].slice(-MAX_REQUESTS)

export const remainingMs = (lastCacheAt: number | null, now: number): number =>
  lastCacheAt === null ? 0 : Math.max(0, TTL_MS - (now - lastCacheAt))

// Verde; amarillo con menos del 40 % del TTL; rojo bajo el umbral de aviso; frío al caducar.
export const levelOf = (remaining: number): Level => {
  if (remaining <= 0) return 'cold'
  if (remaining <= WARN_MS) return 'critical'
  if (remaining < TTL_MS * 0.4) return 'low'
  return 'ok'
}

export const suggestion = (level: Level, promptTokens: number): string => {
  const isBig = promptTokens > 100_000
  if (level === 'ok') return 'Caché viva: continúa.'
  if (level === 'cold') return isBig ? 'Caché fría y contexto grande: usa /compact o /clear.' : 'Caché fría: la próxima solicitud la reescribe.'
  return isBig ? 'Por caducar: sigue ya o usa /compact.' : 'Por caducar: sigue ya para mantenerla.'
}

// Texto de la barra de estado: "⚡ caché 03:12"
export const statusText = (level: Level, remaining: number): string =>
  `${ICONS[level]} caché ${formatClock(remaining)}`

// Leyenda de la barra segmentada; los cuadrados repiten los colores de las celdas.
export const legendText = (r: Pick<CacheRequest, 'read' | 'write' | 'fresh'>): string =>
  `🟩 ${formatTokens(r.read)} leído · 🟨 ${formatTokens(r.write)} escrito · 🟦 ${formatTokens(r.fresh)} nuevo`

// Un aviso por transición a rojo o a frío; nada si la caché ya estaba en ese nivel o no había caché.
export const levelChangeToast = (prev: Level | null, next: Level | null): string | undefined => {
  if (prev === null || next === null || prev === next) return undefined
  if (next === 'critical') return `${ICONS.critical} Caché por caducar: sigue ya o usa /compact.`
  if (next === 'cold') return `${ICONS.cold} Caché caducada: la próxima solicitud la reescribe.`
  return undefined
}

// Celdas rellenas de una barra de `width` celdas para `fraction` (0..1).
export const filledCells = (fraction: number, width: number): number =>
  Math.round(Math.min(Math.max(fraction, 0), 1) * width)

export const timeBar = (fraction: number, width: number): { filled: string; empty: string } => {
  const n = filledCells(fraction, width)
  return { filled: '█'.repeat(n), empty: '░'.repeat(width - n) }
}

// Reparte `width` celdas entre leído/escrito/nuevo (mayor resto); suman siempre `width`.
export const segmentCells = (r: Pick<CacheRequest, 'read' | 'write' | 'fresh'>, width: number) => {
  const keys = ['read', 'write', 'fresh'] as const
  const total = r.read + r.write + r.fresh
  const cells = { read: 0, write: 0, fresh: 0 }
  if (total === 0) return cells
  const rest = { read: 0, write: 0, fresh: 0 }
  for (const key of keys) {
    const exact = (r[key] / total) * width
    cells[key] = Math.floor(exact)
    rest[key] = exact - cells[key]
  }
  const spare = width - cells.read - cells.write - cells.fresh
  for (const key of [...keys].sort((x, y) => rest[y] - rest[x]).slice(0, spare)) cells[key] += 1
  return cells
}

export const hitPercent = (r: Pick<CacheRequest, 'read' | 'write' | 'fresh'>): number => {
  const total = r.read + r.write + r.fresh
  return total === 0 ? 0 : Math.round((r.read / total) * 100)
}

export const groupTurns = (requests: CacheRequest[]): TurnRow[] => {
  const rows = new Map<string, TurnRow>()
  for (const r of requests) {
    const row = rows.get(r.turnId) ?? { turnId: r.turnId, read: 0, write: 0, fresh: 0, requests: 0, hitPercent: 0 }
    row.read += r.read
    row.write += r.write
    row.fresh += r.fresh
    row.requests += 1
    rows.set(r.turnId, row)
  }
  return [...rows.values()].map(row => ({ ...row, hitPercent: hitPercent(row) }))
}

// Columna de ancho fijo con espacios de no separación: igual en terminal y desktop.
export const cell = (text: string, width: number, align: 'left' | 'right' = 'right'): string =>
  align === 'left' ? text.padEnd(width, NBSP) : text.padStart(width, NBSP)
