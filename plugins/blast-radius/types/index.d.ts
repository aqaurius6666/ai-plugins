export type RmItem = { path: string; kind: 'file' | 'dir'; files: number; bytes: number }

export type RmReport = { state: 'running' | 'done'; line: string; items: RmItem[] }

export type PreviewRun = {
  rule: string
  segment: string
  state: 'running' | 'done'
  argv?: string[]
  dir?: string
  // set over the host's environment for the run: COLOR_ENV when the rule asks for colour
  env?: Record<string, string>
  skip?: string
  exitCode?: number
  // output lines as printed, SGR escapes kept: drawn as colour
  lines: string[]
  more: number
}

// the last permission prompt that had something to preview
export type Report = {
  id: string
  command: string
  rm?: RmReport
  previews: PreviewRun[]
  errors: string[]
}

// the pane opened unasked for prompt `opened`; `answered` are prompts already settled
export type PaneState = { opened: string | null; answered: string[] }

declare module 'claude-code' {
  interface PluginState {
    // shell-center's (read, never written): `active` once it runs, `pending` the commands its pane shows
    'shell-center': { active: boolean; pending: { id: string; command: string }[]; sections: string[] }
    'blast-radius': {
      report: Report | null
      // tool_use_ids already previewed
      seen: string[]
      pane: PaneState
    }
  }
}
