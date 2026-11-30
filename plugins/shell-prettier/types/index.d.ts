export type Pending = { id: string; command: string; description?: string }

declare module 'claude-code' {
  interface PluginState {
    'shell-prettier': { pending: Pending[] }
    // shell-center's (read, never written): `active` once it runs, `pending` the commands its pane shows
    'shell-center': { active: boolean; pending: { id: string; command: string }[]; sections: string[] }
  }
}
