import { fields as recordFields } from '../domain/records'
import { numberLabel } from './workspace'
import type { FieldChange, Handoff, InputValue, Item, RunInput, Snapshot, Tone } from './types'

export type DisplayStatus = 'signed' | 'unreviewable' | 'expired' | 'superseded' | 'current'

export const statusMeta: Record<DisplayStatus, { label: string; tone: Tone }> = {
  signed: { label: '已签发', tone: 'good' },
  unreviewable: { label: '不可复核', tone: 'warn' },
  expired: { label: '已过期', tone: 'warn' },
  superseded: { label: '已被新版接替', tone: 'neutral' },
  current: { label: '待签发', tone: 'neutral' },
}

export function handoffOf(handoffs: Handoff[], runId: string): Handoff | undefined {
  return handoffs.find(handoff => handoff.runId === runId)
}

/** 接替关系由修订版的 parentId 派生，无需改写原版对象。 */
export function hasChild(runs: Snapshot[], runId: string): boolean {
  return runs.some(run => run.parentId === runId)
}

export function displayStatus(run: Snapshot, handoff?: Handoff, runs: Snapshot[] = []): DisplayStatus {
  if (handoff) return 'signed'
  if (run.unreviewable || run.inputs.some(input => !input.known)) return 'unreviewable'
  if (run.status === 'expired') return 'expired'
  if (hasChild(runs, run.id)) return 'superseded'
  return 'current'
}

export function versionLabel(run: Snapshot): string {
  return run.kind === 'revision' ? `修订版 · 第 ${run.version} 版` : `原版 · 第 ${run.version} 版`
}

export function shortVersion(run: Snapshot): string {
  return run.kind === 'revision' ? `第 ${run.version} 版（修订）` : `第 ${run.version} 版（原版）`
}

export function fieldMeta(key: string) {
  return recordFields.find(field => field.key === key)
}

export function fieldLabel(key: string): string {
  return fieldMeta(key)?.label ?? key
}

export function fieldUnit(key: string): string | undefined {
  return fieldMeta(key)?.unit
}

export function formatFieldValue(value: InputValue | null | undefined, unit?: string): string {
  if (value === null || value === undefined || value === '') return '不可确认'
  const text = typeof value === 'number' ? numberLabel(value) : String(value)
  return unit ? `${text} ${unit}` : text
}

export type RunDiff = {
  /** 冻结快照与当前记录之间的字段差异（即老师更正的安装角等） */
  changes: FieldChange[]
  /** 快照参数完整、但当前记录已被撤下的输入 */
  missing: RunInput[]
  /** 旧版引用且参数无法确认的输入 */
  unresolved: RunInput[]
}

/**
 * 比对一份演算的冻结装配快照与当前夹柄记录。
 * 只做只读比对：任何差异都不会回写演算。
 */
export function diffRun(run: Snapshot, items: Item[]): RunDiff {
  const changes: FieldChange[] = []
  const missing: RunInput[] = []
  const unresolved: RunInput[] = []
  for (const input of run.inputs) {
    if (!input.known) {
      unresolved.push(input)
      continue
    }
    const current = items.find(item => item.id === input.id)
    if (!current) {
      missing.push(input)
      continue
    }
    for (const field of recordFields) {
      const from = input.values[field.key]
      const to = current.values[field.key]
      if (String(from ?? '') !== String(to ?? '')) {
        changes.push({
          recordId: input.id,
          recordName: input.name,
          field: field.key,
          label: field.label,
          unit: field.unit,
          from: (from ?? null) as InputValue | null,
          to: (to ?? null) as InputValue | null,
        })
      }
    }
  }
  return { changes, missing, unresolved }
}

export type LineageGroup = {
  lineageId: string
  /** 按版本号升序：原版在前，修订版在后 */
  runs: Snapshot[]
  /** 该脉络在 runs（新→旧）中最靠前的下标，用于脉络排序 */
  newestIndex: number
}

/** 把扁平演算列表按更正脉络分组，并保持「最近活动在前」的顺序。 */
export function lineageGroups(runs: Snapshot[]): LineageGroup[] {
  const buckets = new Map<string, { runs: Snapshot[]; newestIndex: number }>()
  runs.forEach((run, index) => {
    const lineageId = run.lineageId || run.id
    const bucket = buckets.get(lineageId) ?? { runs: [], newestIndex: index }
    bucket.runs.push(run)
    bucket.newestIndex = Math.min(bucket.newestIndex, index)
    buckets.set(lineageId, bucket)
  })
  return [...buckets.entries()]
    .map(([lineageId, bucket]) => ({
      lineageId,
      newestIndex: bucket.newestIndex,
      runs: [...bucket.runs].sort((a, b) => a.version - b.version || a.at.localeCompare(b.at)),
    }))
    .sort((a, b) => a.newestIndex - b.newestIndex)
}

export function lineageRuns(runs: Snapshot[], lineageId: string): Snapshot[] {
  return runs
    .filter(run => (run.lineageId || run.id) === lineageId)
    .sort((a, b) => a.version - b.version || a.at.localeCompare(b.at))
}

export function nextVersionNumber(runs: Snapshot[], lineageId: string): number {
  return lineageRuns(runs, lineageId).reduce((max, run) => Math.max(max, run.version), 1) + 1
}

/** 一份演算是否仍可作为签发对象：未签发、可复核、未过期、没有接替它的新版本。 */
export function signable(run: Snapshot, handoff: Handoff | undefined, runs: Snapshot[]): boolean {
  if (handoff) return false
  if (run.unreviewable || run.inputs.some(input => !input.known)) return false
  if (run.status === 'expired') return false
  if (hasChild(runs, run.id)) return false
  return true
}

export function signBlockedReason(run: Snapshot, handoff: Handoff | undefined, runs: Snapshot[], role: string): string {
  if (handoff) return '该版本已签发，每版最多签发一次。'
  if (role !== 'reviewer') return '请切换到复核员后签发。'
  if (run.status === 'expired') return '该版本已标记过期，不能签发；请选择更正后的新版本签发。'
  if (run.unreviewable || run.inputs.some(input => !input.known)) return '该版本含无法确认的装配参数，标记为不可复核，不能签发。'
  if (hasChild(runs, run.id)) return '该原版已有接替它的新版本，请签发最新版本；原版仅作历史留存。'
  return ''
}
