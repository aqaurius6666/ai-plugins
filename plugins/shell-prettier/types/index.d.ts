export type Pending = { id: string; command: string; description?: string }

declare module 'claude-code' {
  interface PluginState {
    'shell-prettier': { pending: Pending[] }
  }
}
