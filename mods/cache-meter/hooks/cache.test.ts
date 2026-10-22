import { test, expect } from 'claude-code/testing'
import {
  ICONS, TTL_MS, addRequest, cell, formatClock, groupTurns, hitPercent, legendText, levelChangeToast, levelOf, remainingMs,
  segmentCells, statusText, suggestion, timeBar, toRequest,
} from './cache'

test('toRequest separa leído, escrito y nuevo', () => {
  const usage = { input_tokens: 100, cache_read_input_tokens: 12000, cache_creation_input_tokens: null }
  expect(toRequest('t1', usage)).toEqual({ turnId: 't1', read: 12000, write: 0, fresh: 100 })
})

test('remainingMs y levelOf', () => {
  expect(remainingMs(null, 1000)).toBe(0)
  expect(remainingMs(0, 60_000)).toBe(TTL_MS - 60_000)
  expect(remainingMs(0, TTL_MS * 2)).toBe(0)
  expect(levelOf(TTL_MS)).toBe('ok')
  expect(levelOf(TTL_MS * 0.4)).toBe('ok')
  expect(levelOf(TTL_MS * 0.4 - 1)).toBe('low')
  expect(levelOf(60_000)).toBe('critical')
  expect(levelOf(0)).toBe('cold')
})

test('formatClock', () => {
  expect(formatClock(75_000)).toBe('01:15')
  expect(formatClock(0)).toBe('00:00')
  expect(formatClock(59_001)).toBe('01:00')
})

test('suggestion', () => {
  expect(suggestion('ok', 0)).toContain('continúa')
  expect(suggestion('critical', 150_000)).toContain('/compact')
  expect(suggestion('cold', 150_000)).toContain('/clear')
  expect(suggestion('cold', 1000)).toContain('reescribe')
})

test('barras: celdas fijas', () => {
  expect(timeBar(0.5, 10)).toEqual({ filled: '█████', empty: '░░░░░' })
  expect(timeBar(2, 4).filled).toBe('████')
  const cells = segmentCells({ read: 700, write: 200, fresh: 100 }, 30)
  expect(cells).toEqual({ read: 21, write: 6, fresh: 3 })
  expect((c => c.read + c.write + c.fresh)(segmentCells({ read: 1, write: 1, fresh: 1 }, 10))).toBe(10)
  expect(segmentCells({ read: 0, write: 0, fresh: 0 }, 10)).toEqual({ read: 0, write: 0, fresh: 0 })
})

test('turnos agrupan solicitudes y calculan hit', () => {
  const rows = groupTurns([
    { turnId: 'a', read: 0, write: 1000, fresh: 0 },
    { turnId: 'a', read: 1000, write: 0, fresh: 0 },
    { turnId: 'b', read: 900, write: 0, fresh: 100 },
  ])
  expect(rows).toHaveLength(2)
  expect(rows[0]).toMatchObject({ requests: 2, read: 1000, write: 1000, hitPercent: 50 })
  expect(rows[1]?.hitPercent).toBe(90)
  expect(hitPercent({ read: 0, write: 0, fresh: 0 })).toBe(0)
})

test('addRequest acota el historial', () => {
  let list: ReturnType<typeof toRequest>[] = []
  for (let i = 0; i < 250; i++) list = addRequest(list, { turnId: String(i), read: 0, write: 0, fresh: 1 })
  expect(list).toHaveLength(200)
  expect(list[0]?.turnId).toBe('50')
})

test('cell usa espacios de no separación', () => {
  expect(cell('ab', 5)).toBe('   ab')
  expect(cell('ab', 5, 'left')).toBe('ab   ')
})

test('statusText usa el icono del nivel', () => {
  expect(statusText('ok', 192_000)).toBe('⚡ caché 03:12')
  expect(statusText('cold', 0)).toBe(`${ICONS.cold} caché 00:00`)
})

test('legendText', () => {
  expect(legendText({ read: 12300, write: 0, fresh: 100 })).toBe('🟩 12.3k leído · 🟨 0 escrito · 🟦 100 nuevo')
})

test('levelChangeToast avisa sólo en transiciones a rojo o frío', () => {
  expect(levelChangeToast('low', 'critical')).toContain('/compact')
  expect(levelChangeToast('critical', 'cold')).toContain('caducada')
  expect(levelChangeToast('ok', 'cold')).toContain('caducada')
  expect(levelChangeToast('critical', 'critical')).toBeUndefined()
  expect(levelChangeToast('cold', 'cold')).toBeUndefined()
  expect(levelChangeToast(null, 'cold')).toBeUndefined()
  expect(levelChangeToast('cold', 'ok')).toBeUndefined()
  expect(levelChangeToast('ok', null)).toBeUndefined()
})
