import { expect, test } from 'claude-code/testing'

test('pane opens on ask and closes once the call is decided', async ($, on) => {
  const events: string[] = []
  on('ui.open', () => {
    events.push('open')
    return { value: { isPlaced: true } }
  })
  on('ui.close', () => {
    events.push('close')
    return { value: undefined }
  })
  on('tool.check', () => ({ decision: 'ask' }))
  on('tool.call', () => ({ result: {} }))

  await $.tool.call({ tool: 'Bash', command: 'a; b' })

  expect(events).toEqual(['open', 'close'])
})
