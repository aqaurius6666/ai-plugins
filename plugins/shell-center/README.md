# shell-center

One pane for the Bash command, or Code Mode script, waiting for your approval. Other plugins draw their sections into it, so a permission prompt opens one pane, not one per plugin.

It draws nothing itself: the pane is the sections, each a rule, the plugin's name, then its content.

- [shell-prettier](../shell-prettier): the command, summary then one part per line.
- [blast-radius](../blast-radius): what an `rm` would delete, and your dry-run output.
- [codemode-preview](../codemode-preview): the Code Mode script, pinned at the top.

Each of those plugins also works without shell-center: it then opens a pane of its own, as before.

## Install

```
/plugin install shell-center --marketplace aqaurius6666/ai-plugins
```

Function hooks must be on: `export CLAUDE_CODE_ENABLE_FUNCTION_HOOKS=1`.

## Use

- The pane opens by itself when a Bash command asks for permission (terminal 144+ columns wide, or 110 once you opened it yourself), and closes once the call has run.
- A Code Mode script (the `REPL` tool, shown as `Code(…)`) runs without asking outside auto mode; the Bash commands it runs ask on their own. The hub lists the script from its start, so when one of its commands asks, the pane shows that command with the script still there. The pane closes once the script ends.
- `/shell-center` opens it by hand.
- `/shell-center doctor` prints whether the hub is active, the sections setting and the commands waiting.
- `/shell-center reload` re-reads the sections setting.

## Pick the sections

By default every section plugin draws into the pane. To choose, list plugin names under `pluginConfigs.shell-center.options.sections` in any `settings.json` (user, project or local; the last source that sets it wins):

```json
{
  "pluginConfigs": {
    "shell-center": {
      "options": { "sections": ["shell-prettier"] }
    }
  }
}
```

A plugin not in the list opens its own pane, as it does without shell-center. Here blast-radius keeps its Blast radius pane. An unset or empty list means every plugin. A `@marketplace` suffix on a name is ignored. Run `/shell-center reload` after a change.

## Add a section from your plugin

shell-center knows no section plugin. A plugin adds its section in its own code, with no dependency on shell-center:

1. Read `active` to know the hub runs, and `sections` to know you join it: an empty list, or one with your plugin's name. While both hold, do not open a pane of your own. Otherwise, open your own pane and draw no section.
2. Hook the hub's pane, draw what the plugins beneath answered (`await next(e)`), then your section after it: a rule, your plugin's name, your content.
3. Draw only for the command the pane shows: the last of the hub's `pending`, by `tool_use_id`. An entry with `tool: 'REPL'` is a Code Mode script: its `command` holds the code.

```tsx
const HUB = { plugin: 'shell-center', key: 'active' } as const
const HUB_PENDING = { plugin: 'shell-center', key: 'pending' } as const

on('ui.render', { component: 'Pane', plugin: '*', requestId: 'shell-center' }, async ($, e, next) => {
  const rest = await next(e)
  const { Box, Text } = $.ui.resolve(e)
  const shown = (await $.state.get(HUB_PENDING).catch(() => undefined))?.value?.at(-1)
  const mine = shown && (await myDataFor(shown.id))
  if (!mine) return rest
  return (
    <Box flexDirection="column">
      {rest}
      <Box flexDirection="column" marginTop={1}>
        <Text mono dimColor wrap="truncate">{'─'.repeat(e.props.bodyColumns)}</Text>
        <Text bold>my-plugin</Text>
        {/* … */}
      </Box>
    </Box>
  )
})
```

Declare the two values you read in your own `types/index.d.ts`:

```ts
declare module 'claude-code' {
  interface PluginState {
    'shell-center': { active: boolean; pending: { id: string; command: string; tool?: 'Bash' | 'REPL' }[]; sections: string[] }
  }
}
```

Notes:

- Use `plugin: '*'` with the hub's `requestId`. A matcher naming `plugin: 'shell-center'` is not heard in `claude plugin test`.
- The hub only passes `next(e)` on, so a section is drawn wherever its plugin sits in the chain. Sections keep the chain's order; it cannot be set. A section drawn before `rest` instead of after sits above every section that appends, as codemode-preview's does.
- `active` stays true for the rest of the session if shell-center is turned off mid-session: section plugins then open no pane until the next session.

## Develop

```bash
claude plugin test .
claude plugin validate .
```
