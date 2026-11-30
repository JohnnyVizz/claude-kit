import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

const PLUGIN = 'savvy-progress'
const pane = { title: '', isFocused: false, bodyColumns: 60, placement: 'dock', scroll: { offset: 0, bodyRows: 30 }, view: {} } as const

// A user home with one installed plugin, `crew`, whose `designer` agent is green and `plain` has no color.
const FILES: Record<string, string> = {
  '/h/.claude/plugins/installed_plugins.json': JSON.stringify({
    plugins: { 'crew@market': [{ installPath: '/h/cache/crew/1.0.0' }] },
  }),
  '/h/cache/crew/1.0.0/agents/designer.md': '---\nname: designer\ncolor: green\n---\n\nDraws.',
  '/h/cache/crew/1.0.0/agents/plain.md': '---\nname: plain\n---\n\nNo color.',
  '.claude/agents/reviewer.md': '---\nname: reviewer\ncolor: "purple"\n---\n',
}

// The engine hands the hook a relative path resolved against the working directory.
const fileAt = (path: string): string | undefined =>
  FILES[path] ?? Object.entries(FILES).find(([k]) => !k.startsWith('/') && path.endsWith('/' + k))?.[1]

const spawn = async ($: Engine, on: On, subagentType: string) => {
  mock.clock(on)
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('env.get', (_$, e) => ({ value: e.name === 'HOME' ? '/h' : undefined }) as never)
  on('fs.exists', (_$, e) => ({ value: fileAt(e.path) !== undefined }) as never)
  on('fs.read', (_$, e) => {
    const text = fileAt(e.path)
    if (text === undefined) throw new Error(`ENOENT ${e.path}`)
    return { value: text } as never
  })
  on('agent.spawn', () => ({ model: 'claude-opus-5-5', agentId: 'a1' }))
  await $.agent.spawn({ tool_use_id: 't1', prompt: 'p', description: 'Work', subagentType, provider: 'engine', parentModel: 'claude-opus-5-5', background: false, fork: false } as never)
  const ui = await $.ui.mount({ plugin: PLUGIN, surface: 'terminal', component: 'Pane', requestId: 'savvy-agents', props: pane })
  return (await ui.find({ type: 'Text', text: '▣' }))?.props.color
}

test("a plugin agent's own color paints its row", async ($, on) => {
  expect(await spawn($, on, 'crew:designer')).toBe('#1D9E75')
})

test("a project agent's own color paints its row", async ($, on) => {
  expect(await spawn($, on, 'reviewer')).toBe('#7F77DD')
})

test('an agent without a color keeps the grey', async ($, on) => {
  expect(await spawn($, on, 'crew:plain')).toBe('#888780')
})

test('a built-in agent with no definition keeps the grey', async ($, on) => {
  expect(await spawn($, on, 'general-purpose')).toBe('#888780')
})
