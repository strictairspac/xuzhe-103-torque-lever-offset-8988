export type InputValue = string | number
export type Field = { key: string; label: string; type: 'number' | 'text' | 'select'; unit?: string; min?: number; max?: number; step?: number; options?: string[] }
export type Item = { id: string; name: string; group: string; values: Record<string, InputValue>; note: string }
export type Scenario = { name: string; description: string; values: Record<string, InputValue> }
export type Tone = 'good' | 'warn' | 'neutral'
export type Finding = { id: string; title: string; detail: string; value: string; tone: Tone }
export type Metric = { label: string; value: string; detail: string }
export type Mark = { label: string; value: number; limit?: number; group?: string }
export type PlotBlock = { x: number; y: number; width: number; height: number; label?: string; tone?: Tone }
export type PlotPath = { points: [number, number][]; tone?: Tone; color?: string; filled?: boolean }
export type PlotLayout = { width: number; height: number; blocks?: PlotBlock[]; paths?: PlotPath[] }
export type Plot = { title: string; unit: string; marks: Mark[]; variant: 'bars' | 'line' | 'range' | 'matrix' | 'stack'; layout?: PlotLayout }
export type Result = { headline: string; summary: string; metrics: Metric[]; findings: Finding[]; plot: Plot }
export type Parameters = Record<string, InputValue>

export type Role = 'operator' | 'reviewer' | 'reader'

/**
 * 演算时冻结的一条夹柄记录装配参数。
 * 旧版演算只保存「名称 · id」文本引用；迁移时若仍能找到记录则回填快照，
 * 找不到时 known=false，对应版本只能标记为不可复核，禁止补猜。
 */
export type RunInput = {
  id: string
  name: string
  group: string
  note: string
  values: Record<string, InputValue>
  known: boolean
  /** 由 v1 文本引用在迁移时按当前记录回填，仅用于兼容历史演算 */
  backfilled?: boolean
}

/** draft：正常版本；expired：老师显式标记过期；superseded 不再写入，
 *  新版接替关系由 revision.parentId 派生，保证原版演算不被改写。 */
export type RunLifecycle = 'draft' | 'expired' | 'superseded'
export type VersionKind = 'original' | 'revision'
export type DispositionChoice = 'recompute' | 'expire'

export type FieldChange = {
  recordId: string
  recordName: string
  field: string
  label: string
  unit?: string
  /** 演算快照中的旧值；null 表示快照缺失 */
  from: InputValue | null
  /** 当前记录中的新值；null 表示记录已撤下 */
  to: InputValue | null
}

export type Correction = {
  lineageId: string
  /** 该修订版在脉络中的版本号（从 1 起） */
  version: number
  parentId: string
  action: DispositionChoice
  reason: string
  at: string
  changes: FieldChange[]
}

export type Snapshot = {
  id: string
  at: string
  scenario: string
  /** 演算时的方案控制参数（目标力矩、刻度上限等），一并冻结 */
  parameters: Parameters
  /** 演算时所选记录的完整装配参数快照 */
  inputs: RunInput[]
  result: Result
  /** 同一更正脉络共享 lineageId；首个版本的 lineageId 等于自身 id */
  lineageId: string
  /** 脉络内版本号，1 为原版 */
  version: number
  kind: VersionKind
  /** 修订版指向其直接原版/上一版 */
  parentId?: string
  status: RunLifecycle
  correction?: Correction
  expiredAt?: string
  expireReason?: string
  unreviewable?: boolean
  unreviewableReason?: string
  /** v1 遗留的原始文本引用，迁移后保留，确保历史可恢复 */
  legacyInputs?: string[]
}

export type Handoff = { runId: string; at: string; note: string }
export type State = { items: Item[]; runs: Snapshot[]; handoffs: Handoff[]; role: Role }
