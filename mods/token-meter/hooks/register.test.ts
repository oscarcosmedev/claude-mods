import { test, expect } from 'claude-code/testing'
import { formatTokens, formatUsd, progressBar, statusText, toastText } from './register'

const usage = { input_tokens: 100, output_tokens: 850, cache_creation_input_tokens: 200, cache_read_input_tokens: 12000 }

test('formatTokens', () => {
  expect(formatTokens(850)).toBe('850')
  expect(formatTokens(12300)).toBe('12.3k')
  expect(formatTokens(200000)).toBe('200k')
  expect(formatTokens(1_000_000)).toBe('1M')
  expect(formatTokens(1_200_000)).toBe('1.2M')
})

test('formatUsd', () => {
  expect(formatUsd(0.4567)).toBe('$0.457')
  expect(formatUsd(12.345)).toBe('$12.35')
})

test('progressBar', () => {
  expect(progressBar(0)).toBe('▱▱▱▱▱▱▱▱▱▱')
  expect(progressBar(21)).toBe('▰▰▱▱▱▱▱▱▱▱')
  expect(progressBar(100)).toBe('▰▰▰▰▰▰▰▰▰▰')
  expect(progressBar(150)).toBe('▰▰▰▰▰▰▰▰▰▰')
})

test('statusText', () => {
  expect(statusText(undefined, 200000)).toBeUndefined()
  expect(statusText(42100, 200000, 21, 0.4567)).toBe('🧠 42.1k / 200k tokens · 🟢 ▰▰▱▱▱▱▱▱▱▱ 21% · 💰 $0.457')
  expect(statusText(42100, 200000)).toBe('🧠 42.1k / 200k tokens')
  expect(statusText(170000, 200000, 85)).toContain('🔴')
  expect(statusText(120000, 200000, 60)).toContain('🟡')
})

test('toastText', () => {
  expect(toastText(usage)).toBe('💬 Respuesta · ⬆️ 12.3k entrada · ⬇️ 850 salida')
  expect(toastText(usage, 0.0234)).toBe('💬 Respuesta · ⬆️ 12.3k entrada · ⬇️ 850 salida · 💰 $0.023')
})
