// A Bash command waiting for the person's approval
export type Pending = { id: string; command: string }

declare module 'claude-code' {
  interface PluginState {
    'shell-center': {
      // true once this plugin has started: section plugins draw into this pane instead of their own
      active: boolean
      // oldest first; the pane shows the newest
      pending: Pending[]
    }
  }
}
