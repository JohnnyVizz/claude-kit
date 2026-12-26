import { expect, mock, test } from 'claude-code/testing'

// `any` opens the panel once per session: a person who closed it has it stay closed,
// also when savvy workers and other subagents take turns.
test('autoOpen any: other subagents open the panel once, whatever starts in between', { options: { autoOpen: 'any' } }, async ($, on) => {
  mock.clock(on)
  const opened: string[] = []
  on('ui.open', (_$, e) => {
    opened.push(e.id)
    return { value: { isPlaced: true } }
  })
  on('agent.spawn', (_$, e) => ({ model: 'claude-opus-5-5', agentId: e.tool_use_id }))
  const spawn = async (tool_use_id: string, subagentType: string): Promise<number> => {
    await $.agent.spawn({ tool_use_id, subagentType, description: tool_use_id, prompt: 'p' } as never)
    return opened.length
  }

  expect(await spawn('a1', 'Explore')).toBe(1)
  expect(await spawn('a2', 'savvy-light')).toBe(2)
  expect(await spawn('a3', 'Explore')).toBe(2)
  expect(await spawn('a4', 'savvy-light')).toBe(2)
})
