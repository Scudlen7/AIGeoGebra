export type CommandStatus = 'ok' | 'failed' | 'skipped' | 'rolledBack'

export type CommandResult = {
  command: string
  status: CommandStatus
  labels: string[]
  error: string | null
  value?: string | null
}

export type GgbObject = {
  name: string
  type: string
  command: string
  value: string | null
}

export type CommandRound = {
  turn: number
  batches: CommandResult[][]
  archived?: boolean
}

export type ConstructionReport = {
  results: CommandResult[]
  timeline?: CommandRound[]
  objects: GgbObject[]
  hint: string
  warnings?: string[]
  boardXml?: string
}

export type TurnActivity = {
  phase: 'thinking' | 'tool' | 'retrying' | 'answering'
  label: string
  steps: string[]
}

export type ChatTurn = {
  role: 'user' | 'assistant'
  content: string
  interruption?: 'stopped' | 'failed'
  attachmentCount?: number
  image?: string
  images?: string[]
  reasoning?: string
  durationMs?: number
  steps?: string[]
}

export type CalculatorMode = 'geometry' | '3d' | 'probability' | 'scientific' | 'graphing' | 'cas'

export type AngleUnit = 'degree' | 'radian'

export type ModeSession = {
  angleUnit?: AngleUnit
  messages: ChatTurn[]
  input: string
  report: ConstructionReport | null
}

export type SessionMap = Record<CalculatorMode, ModeSession>
