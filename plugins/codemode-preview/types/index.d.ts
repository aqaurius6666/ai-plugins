// A Code Mode script (the REPL tool's call) waiting for the person's approval, or running
export type Pending = { id: string; code: string; description?: string }

declare module 'claude-code' {
  interface PluginState {
    'codemode-preview': { pending: Pending[] }
    // shell-center's (read, never written): `active` once it runs, `pending` the calls its pane shows
    'shell-center': { active: boolean; pending: { id: string; command: string; tool?: 'Bash' | 'REPL' }[]; sections: string[] }
  }
}
