import { expect, test } from 'claude-code/testing'

const MSG = { plugin: 'copy-segment', surface: 'terminal', component: 'AssistantMessage' } as const

const TEXT = [
  'intro',
  '',
  '| a | b |',
  '|---|---|',
  '| 1 | 2 |',
  '',
  '```bash',
  'echo hi',
  'ls -la',
  '```',
].join('\n')

test('a table and a code block each get a button that copies only that segment', async ($, on) => {
  const copied: string[] = []
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })

  const ui = await $.ui.mount({ ...MSG, props: { text: TEXT, isFirstOfReply: true } })
  await ui.press({ key: 'seg0' })
  await ui.press({ key: 'seg1' })

  expect(copied).toEqual(['| a | b |\n|---|---|\n| 1 | 2 |', 'echo hi\nls -la'])
  await ui.unmount()
})

test('each blockquote gets a button that copies it without the quote markers', async ($, on) => {
  const copied: string[] = []
  on('ui.copy', (_, e) => {
    copied.push(e.text)

    return { value: { isCopied: true } }
  })

  const text = [
    '| a | b |',
    '|---|---|',
    '| 1 | 2 |',
    '> Hi, the `foo` flow exists.',
    '>',
    '> One | thing.',
    '',
    'question?',
    '',
    '> second',
    '',
    '```',
    '> not a quote',
    '```',
  ].join('\n')
  const ui = await $.ui.mount({ ...MSG, props: { text, isFirstOfReply: true } })
  await ui.press({ key: 'seg0' })
  await ui.press({ key: 'seg1' })
  await ui.press({ key: 'seg2' })
  await ui.press({ key: 'seg3' })

  expect(copied).toEqual([
    '| a | b |\n|---|---|\n| 1 | 2 |',
    'Hi, the `foo` flow exists.\n\nOne | thing.',
    'second',
    '> not a quote',
  ])
  await ui.unmount()
})

test('plain text gets no buttons', async $ => {
  const ui = await $.ui.mount({ ...MSG, props: { text: 'just words', isFirstOfReply: true } })

  expect(await ui.find({ type: 'Button' })).toBeUndefined()
  await ui.unmount()
})
