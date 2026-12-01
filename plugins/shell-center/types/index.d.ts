// A Bash command, or a Code Mode script (REPL tool: `command` holds its code), waiting for the person's approval
export type Pending = { id: string; command: string; tool?: 'Bash' | 'REPL' }

declare module 'claude-code' {
  interface PluginState {
    'shell-center': {
      // true once this plugin has started: section plugins draw into this pane instead of their own
      active: boolean
      // oldest first; the pane shows the newest
      pending: Pending[]
      // plugins that draw into this pane; empty: all. A plugin not listed opens its own pane.
      sections: string[]
    }
  }
}
