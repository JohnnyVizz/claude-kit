import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'
import type { On } from 'claude-code'

const BAND = { component: 'AbovePrompt', props: { hasSurvey: false, isWorking: false, maxRows: 10, bodyColumns: 100 } as never } as const

async function session($: Engine, on: On) {
  mock.clock(on, { now: Date.parse('2026-10-10T02:00:00Z') })
  mock.env(on, { LANG: 'en_US.UTF-8' })
  on('settings.read', async () => ({ value: {} }) as never)
  on('session.start', async () => ({ cwd: '/repo' }) as never)
  await $.session.start({ source: 'startup', cwd: '/repo', surface: 'terminal', isInteractive: true } as never)
  await $.tool.call({ tool: 'mcp__savvy-progress__progress', title: 'Ship it', total: 4, done: 1, phase: 'delegate' } as never)
}

async function band($: Engine, surface: 'terminal' | 'desktop') {
  const ui = await $.ui.mount({ plugin: 'savvy-progress', surface, ...BAND })
  const svg = await ui.findAll({ type: 'Svg' })
  const title = await ui.findAll({ type: 'Text', text: /^Ship it$/ })
  const label = await ui.findAll({ type: 'Text', text: /^Tasks 1\/4$/ })
  await ui.unmount()
  return { svg: svg.length, title: title.length, label: label.length }
}

test('terminal: the row draws the title, bar and label as text, not an Svg', async ($, on) => {
  await session($, on)
  expect(await band($, 'terminal')).toEqual({ svg: 0, title: 1, label: 1 })
})

test('desktop: the row is still one Svg', async ($, on) => {
  await session($, on)
  expect(await band($, 'desktop')).toEqual({ svg: 1, title: 0, label: 0 })
})

// Chinese, Japanese and Korean characters take two terminal cells each.
test('terminal: a CJK title gets a slot as wide as it draws', async ($, on) => {
  await session($, on)
  const slot = async (title: string): Promise<unknown> => {
    await $.tool.call({ tool: 'mcp__savvy-progress__progress', title } as never)
    const ui = await $.ui.mount({ plugin: 'savvy-progress', surface: 'terminal', ...BAND })
    const width = (await ui.findAll({ type: 'Box' })).map(box => box.props.width).find(w => w !== undefined)
    await ui.unmount()
    return width
  }
  // Two more cells for the dot before the title; never more than 30 in all.
  expect(await slot('Fix login bug')).toBe(13 + 2)
  expect(await slot('修复登录页面的错误')).toBe(18 + 2)
  expect(await slot('ログイン v2')).toBe(11 + 2)
  expect(await slot('修'.repeat(40))).toBe(30)
})
