import { meta } from './workspace'
import type { Correction, Handoff, Item, Parameters, Result, RunInput, Snapshot, State } from './types'

const key = meta.slug + ':workspace:v1'

function parseLegacyRef(text: string): { name: string; id: string } {
  const separator = ' · '
  const index = text.lastIndexOf(separator)
  if (index >= 0) return { name: text.slice(0, index), id: text.slice(index + separator.length) }
  return { name: text, id: '' }
}

/**
 * 把任意来源（v1 文本引用或新版结构化快照）的输入归一化为 RunInput。
 * v1 演算只存了「记录名 · 记录 id」：记录仍在时用当前记录回填当时参数
 * （升级时刻的记录即演算所依据的数据）；记录已撤下则 known=false，
 * 绝不猜测其旧参数。
 */
function normalizeInput(raw: unknown, items: Item[]): RunInput {
  if (raw && typeof raw === 'object') {
    const value = raw as Record<string, unknown>
    const rawValues = value.values
    const values = (rawValues && typeof rawValues === 'object' ? rawValues : {}) as Record<string, string | number>
    const known = value.known !== false && Object.keys(values).length > 0
    return {
      id: String(value.id ?? ''),
      name: String(value.name ?? value.id ?? '未命名夹柄记录'),
      group: String(value.group ?? ''),
      note: String(value.note ?? ''),
      values: { ...values },
      known,
      backfilled: value.backfilled === true,
    }
  }
  const ref = parseLegacyRef(String(raw ?? ''))
  const item = items.find(candidate => candidate.id === ref.id)
  if (item) {
    return {
      id: item.id,
      name: item.name,
      group: item.group,
      note: item.note,
      values: structuredClone(item.values),
      known: true,
      backfilled: true,
    }
  }
  return { id: ref.id, name: ref.name || '已撤下的夹柄记录', group: '', note: '', values: {}, known: false }
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value ? value : undefined
}

function normalizeRun(raw: unknown, items: Item[]): Snapshot {
  const source = (raw ?? {}) as Record<string, unknown>
  const rawInputs = Array.isArray(source.inputs) ? source.inputs : []
  const inputs = rawInputs.map(entry => normalizeInput(entry, items))
  const unresolved = inputs.filter(input => !input.known)
  const version = typeof source.version === 'number' && Number.isFinite(source.version) && (source.version as number) > 0
    ? (source.version as number)
    : 1
  const unreviewable = source.unreviewable === true || unresolved.length > 0
  const unreviewableReason = typeof source.unreviewableReason === 'string' && source.unreviewableReason
    ? source.unreviewableReason
    : unresolved.length
      ? '该演算引用的夹柄记录已撤下，而旧版演算未保存当时装配参数，无法确认：' +
        unresolved.map(input => input.name + (input.id ? `（${input.id}）` : '')).join('、')
      : undefined
  const status: Snapshot['status'] = source.status === 'expired' || source.status === 'superseded' || source.status === 'draft'
    ? source.status
    : 'draft'
  const legacyInputs = rawInputs.length && rawInputs.every(entry => typeof entry === 'string')
    ? rawInputs as string[]
    : undefined
  const id = typeof source.id === 'string' && source.id ? source.id : crypto.randomUUID()
  return {
    id,
    at: optionalString(source.at) ?? new Date().toISOString(),
    scenario: optionalString(source.scenario) ?? '未命名方案',
    parameters: (source.parameters && typeof source.parameters === 'object' ? source.parameters : {}) as Parameters,
    inputs,
    result: source.result as Result,
    lineageId: optionalString(source.lineageId) ?? id,
    version,
    kind: source.kind === 'revision' ? 'revision' : 'original',
    parentId: optionalString(source.parentId),
    status,
    correction: (source.correction as Correction | undefined) ?? undefined,
    expiredAt: optionalString(source.expiredAt),
    expireReason: optionalString(source.expireReason),
    unreviewable,
    unreviewableReason,
    legacyInputs,
  }
}

export function migrateState(data: Record<string, unknown>): State {
  const items = Array.isArray(data.items) ? (data.items as Item[]) : []
  const runs = Array.isArray(data.runs) ? (data.runs as unknown[]).map(run => normalizeRun(run, items)) : []
  const handoffs = Array.isArray(data.handoffs) ? (data.handoffs as Handoff[]) : []
  const role = data.role === 'operator' || data.role === 'reviewer' || data.role === 'reader' ? data.role : 'operator'
  return { items, runs, handoffs, role }
}

export function readState(): State | undefined {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return undefined
    const data = JSON.parse(raw) as Record<string, unknown> | null
    if (!data || !Array.isArray(data.items) || !Array.isArray(data.runs) || !Array.isArray(data.handoffs)) return
    if (!['operator', 'reviewer', 'reader'].includes(String(data.role))) return
    const state = migrateState(data)
    // 固化迁移结果：结构化快照与 legacyInputs 同时保留，旧演算可恢复、可复核。
    try {
      localStorage.setItem(key, JSON.stringify(state))
    } catch {
      // 写入失败时仍使用内存中的迁移结果继续运行。
    }
    return state
  } catch {
    return undefined
  }
}

export function writeState(state: State) {
  try {
    localStorage.setItem(key, JSON.stringify(state))
    return ''
  } catch {
    return '浏览器无法保存本次更改，请释放存储空间后重试，或先导出交接凭证。'
  }
}

/** 供测试与排障使用：读取当前站点存储键名。 */
export const storageKey = key
