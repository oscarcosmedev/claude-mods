import { atom, read, update } from 'claude-code'
import type { Register, Timer } from 'claude-code'


import {
  COLORS, EMPTY, ICONS, TTL_MS, addRequest, cell, formatClock, formatTokens, groupTurns, hitPercent, legendText,
  levelChangeToast, levelOf, remainingMs, segmentCells, statusText, suggestion, timeBar, toRequest,
} from './cache'
import type { Level } from './cache'

const PANE = 'cache'
const BAR_WIDTH = 30
const requests = atom({ plugin: 'cache-meter', key: 'requests' } as const, [])
const lastCacheAt = atom({ plugin: 'cache-meter', key: 'lastCacheAt' } as const, null)
const now = atom({ plugin: 'cache-meter', key: 'now' } as const, 0)

export const register: Register = on => {
  let ticker: Timer | undefined
  // Espejo de lastCacheAt para el reloj, que no dibuja y no lee átomos.
  let cacheAt: number | null = null
  let prevLevel: Level | null = null
  let shownStatus: string | undefined

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'cache',
      description: 'Panel de la caché de prompts: tiempo restante, última solicitud y turnos',
    })
    await update($, requests, () => [])
    await update($, lastCacheAt, () => null)
    cacheAt = null
    ticker?.cancel()
    ticker = $.clock.every(1000, async () => {
      const t = await $.clock.now()
      await update($, now, () => t)

      const remaining = remainingMs(cacheAt, t)
      const level = cacheAt === null ? null : levelOf(remaining)
      const status = level === null ? undefined : statusText(level, remaining)
      if (status !== shownStatus) {
        shownStatus = status
        $.ui.status(status)
      }
      const toast = levelChangeToast(prevLevel, level)
      if (toast) $.ui.toast(toast)
      prevLevel = level
    })

    return next(e)
  })

  on('command.run', { command: 'cache' }, async $ => {
    await $.ui.open({ id: PANE, title: 'Caché de prompts' })

    return { text: 'Panel de caché abierto.' }
  })

  // Una solicitud por paso; sólo el hilo principal (la caché de un subagente es otra).
  on('turn.step', async function* ($, e, next) {
    const step = yield* next(e)

    if (e.agentId === undefined && step.usage) {
      const request = toRequest(e.turnId, step.usage)
      await update($, requests, list => addRequest(list, request))
      if (request.read + request.write > 0) {
        const t = await $.clock.now()
        cacheAt = t
        await update($, lastCacheAt, () => t)
        await update($, now, () => t)
      }
    }

    return step
  })

  // Tras compactar, el prefijo cambia: la caché queda fría hasta la próxima solicitud.
  on('session.compact', async ($, e, next) => {
    cacheAt = null
    await update($, lastCacheAt, () => null)

    return next(e)
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const at = await read($, lastCacheAt)
    if (e.props.hasSurvey || at === null) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, requests)
    const remaining = remainingMs(at, await read($, now))
    const level = levelOf(remaining)
    const bar = timeBar(remaining / TTL_MS, 10)
    const prompt = list[list.length - 1] ?? EMPTY

    return (
      <Box>
        <Text color={COLORS[level]}>
          {`${ICONS[level]} caché `}{bar.filled}<Text dimColor>{bar.empty}</Text>{` ${formatClock(remaining)} `}
        </Text>
        <Text dimColor>{suggestion(level, prompt.read + prompt.write + prompt.fresh)}</Text>
      </Box>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const list = await read($, requests)
    const at = await read($, lastCacheAt)
    const remaining = remainingMs(at, await read($, now))
    const level = levelOf(remaining)
    const time = timeBar(remaining / TTL_MS, BAR_WIDTH)
    const last = list[list.length - 1]
    const cells = segmentCells(last ?? EMPTY, BAR_WIDTH)
    const turns = groupTurns(list).slice(-Math.max(1, (e.viewport?.rows ?? 24) - 12))

    return (
      <Box flexDirection="column">
        <Text bold>{`${ICONS[level]} Tiempo restante`}</Text>
        <Text color={COLORS[level]}>
          {time.filled}<Text dimColor>{time.empty}</Text>{` ${formatClock(remaining)}`}
        </Text>
        <Text dimColor>{suggestion(level, last ? last.read + last.write + last.fresh : 0)}</Text>
        <Text> </Text>
        <Text bold>📊 Última solicitud</Text>
        {last ? (
          <Box flexDirection="column">
            <Text>
              <Text color="green">{'█'.repeat(cells.read)}</Text>
              <Text color="yellow">{'█'.repeat(cells.write)}</Text>
              <Text color="cyan">{'█'.repeat(cells.fresh)}</Text>
              {` ${hitPercent(last)}% leído`}
            </Text>
            <Text dimColor>{legendText(last)}</Text>
          </Box>
        ) : (
          <Text dimColor>Sin solicitudes todavía.</Text>
        )}
        <Text> </Text>
        <Text bold>🗂️ Por turno</Text>
        <Text bold>{cell('Turno', 6) + cell('Sol.', 5) + cell('Leído', 9) + cell('Escrito', 9) + cell('Nuevo', 9) + cell('Hit', 6)}</Text>
        {turns.map((t, i) => (
          <Text color={t.hitPercent >= 80 ? 'green' : t.hitPercent >= 40 ? 'yellow' : 'red'}>
            {cell(String(i + 1), 6) + cell(String(t.requests), 5) + cell(formatTokens(t.read), 9) +
              cell(formatTokens(t.write), 9) + cell(formatTokens(t.fresh), 9) + cell(`${t.hitPercent}%`, 6)}
          </Text>
        ))}
      </Box>
    )
  })
}
