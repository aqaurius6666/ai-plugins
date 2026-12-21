export type PrStatus = {
  state: 'OPEN' | 'MERGED' | 'CLOSED'
  isDraft: boolean
  review: string
  checks: 'passing' | 'failing' | 'pending' | 'none'
  mergeable: string
}

export type Pr = {
  url: string
  repo: string
  number: number
  at: number
  title?: string
  status?: PrStatus
  checkedAt?: number
  error?: string
}

declare module 'claude-code' {
  interface PluginState {
    'session-prs': { prs: Shaped<Pr[]>; isHidden: boolean; tick: number }
  }
}
