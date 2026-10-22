import { expect, test } from 'claude-code/testing'

const PANE = {
  plugin: 'cache-meter',
  component: 'Pane',
  requestId: 'cache',
  props: {
    title: 'Caché de prompts',
    isFocused: false,
    bodyColumns: 60,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 20 },
    view: {},
  },
} as const

test('el panel muestra la última solicitud y el turno, en toda superficie', async ($, on) => {
  on('command.register', () => ({ value: { command: 'cache' } }))
  on('clock.every', () => ({ value: undefined }))
  on('ui.status', () => ({ value: undefined }))
  on('clock.now', () => ({ value: 1000 }))
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('turn.step', async function* () {
    return {
      turnId: 't1', index: 0, answer: '', toolUses: [], stopReason: 'end_turn',
      usage: { model: 'm', input_tokens: 100, output_tokens: 5, cache_read_input_tokens: 900, cache_creation_input_tokens: 0 },
    }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  for await (const _ of $.turn.step({ turnId: 't1', index: 0, model: 'm', messageCount: 1 })) void _

  for (const surface of ['terminal', 'desktop'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text', text: /90% leído/ }))?.text).toContain('90% leído')
    expect(await ui.find({ type: 'Text', text: /🟩 900 leído · 🟨 0 escrito · 🟦 100 nuevo/ })).toBeTruthy()
    await ui.unmount()
  }
})
