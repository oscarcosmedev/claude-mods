import type { Register } from 'claude-code'

const BAR_WIDTH = 10

// 850 → "850", 12300 → "12.3k", 200000 → "200k", 1_000_000 → "1M"
export const formatTokens = (n: number): string => {
  const trim = (x: number) => x.toFixed(1).replace(/\.0$/, '')
  if (n < 1000) return String(n)
  if (n < 1_000_000) return `${trim(n / 1000)}k`
  return `${trim(n / 1_000_000)}M`
}

export const formatUsd = (usd: number): string => `$${usd.toFixed(usd < 1 ? 3 : 2)}`

// 21% → "▰▰▱▱▱▱▱▱▱▱"
export const progressBar = (percent: number): string => {
  const filled = Math.round((Math.min(Math.max(percent, 0), 100) / 100) * BAR_WIDTH)
  return '▰'.repeat(filled) + '▱'.repeat(BAR_WIDTH - filled)
}

// 🟢 hasta 50%, 🟡 hasta 80%, 🔴 después
const levelIcon = (percent: number): string => (percent < 50 ? '🟢' : percent < 80 ? '🟡' : '🔴')

type Usage = {
  input_tokens: number
  output_tokens: number
  cache_creation_input_tokens: number
  cache_read_input_tokens: number
}

export const statusText = (
  tokens: number | undefined,
  window: number,
  percent?: number,
  usd?: number,
): string | undefined => {
  if (tokens === undefined) return undefined
  const parts = [`🧠 ${formatTokens(tokens)} / ${formatTokens(window)} tokens`]
  if (percent !== undefined) parts.push(`${levelIcon(percent)} ${progressBar(percent)} ${percent}%`)
  if (usd !== undefined) parts.push(`💰 ${formatUsd(usd)}`)
  return parts.join(' · ')
}

export const toastText = (u: Usage, usd?: number): string => {
  const input = u.input_tokens + u.cache_creation_input_tokens + u.cache_read_input_tokens
  const parts = ['💬 Respuesta', `⬆️ ${formatTokens(input)} entrada`, `⬇️ ${formatTokens(u.output_tokens)} salida`]
  if (usd !== undefined) parts.push(`💰 ${formatUsd(usd)}`)
  return parts.join(' · ')
}

export const register: Register = on => {
  let costAtTurnStart: number | undefined

  on('turn.start', async ($, e, next) => {
    costAtTurnStart = (await $.session.usage()).cost?.usd
    return next(e)
  }).catch(($, e, next) => next(e))

  on('session.measure', ($, e, next) => {
    const { tokens, window, percent } = e.context
    $.ui.status(statusText(tokens, window, percent, e.cost?.usd))
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined && e.usage) {
      const costNow = (await $.session.usage()).cost?.usd
      const usd = costNow !== undefined && costAtTurnStart !== undefined ? costNow - costAtTurnStart : undefined
      $.ui.toast(toastText(e.usage, usd))
    }
    return next(e)
  }).catch(($, e, next) => next(e))
}
