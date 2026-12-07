import { fields, seedRecords } from '../domain/records'
import { controls } from '../domain/controls'
import { readState, writeState } from './storage'
import { evaluate } from '../domain/analysis'
import { validateFields } from './validation'
import { diffRun } from './versioning'
import type { Correction, DispositionChoice, Item, Parameters, Result, RunInput, Snapshot, State } from './types'

export function createWorkspace() {
  let current: State = readState() ?? { items: structuredClone(seedRecords), runs: [], handoffs: [], role: 'operator' }
  const observers = new Set<() => void>()

  function commit(next: State) {
    const error = writeState(next)
    if (!error) {
      current = next
      for (const refresh of observers) refresh()
    }
    return error
  }

  return {
    state: () => current,
    subscribe(refresh: () => void) {
      observers.add(refresh)
      return () => { observers.delete(refresh) }
    },
    role(role: State['role']) { return commit({ ...current, role }) },
    save(source: Item) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      const item = { ...source, name: source.name.trim(), group: source.group.trim(), values: { ...source.values } }
      if (!item.name || !item.group) return '请填写记录名称和分组。'
      const error = validateFields(fields, item.values)
      if (error) return error
      if (!item.id) return commit({ ...current, items: [...current.items, { ...item, id: crypto.randomUUID() }] })
      return commit({ ...current, items: current.items.map(existing => existing.id === item.id ? item : existing) })
    },
    remove(id: string) {
      if (current.role !== 'operator') return '当前身份仅可查看原始记录。'
      // 仅删除当前记录目录；已保存演算中的冻结快照与历史版本不受影响。
      return commit({ ...current, items: current.items.filter(item => item.id !== id) })
    },
    run(parameters: Parameters, scenario: string, selected: string[]) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const items = current.items.filter(item => selected.includes(item.id))
      if (!items.length) return '请至少选择一条记录。'
      const error = validateFields(controls, parameters)
      if (error) return error
      try {
        const id = crypto.randomUUID()
        const run: Snapshot = {
          id,
          at: new Date().toISOString(),
          scenario,
          parameters: { ...parameters },
          // 冻结每条输入记录当时的完整装配参数，签发凭证据此还原。
          inputs: items.map(item => ({
            id: item.id,
            name: item.name,
            group: item.group,
            note: item.note,
            values: { ...item.values },
            known: true,
          } satisfies RunInput)),
          result: evaluate(items, parameters),
          lineageId: id,
          version: 1,
          kind: 'original',
          status: 'draft',
        }
        return commit({ ...current, runs: [run, ...current.runs] })
      } catch {
        return '演算未完成，请检查当前输入和参数。'
      }
    },
    sign(runId: string, note: string) {
      if (current.role !== 'reviewer') return '请切换到复核员后签发。'
      if (!note.trim()) return '请填写交接说明。'
      const run = current.runs.find(item => item.id === runId)
      if (!run) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) return '这份记录已签发，每版最多签发一次。'
      if (run.unreviewable || run.inputs.some(input => !input.known)) return '该版本含无法确认的装配参数，已标为不可复核，不能签发。'
      if (run.status === 'expired') return '该版本已标记过期，不能签发；请签发更正后的新版本。'
      if (current.runs.some(child => child.parentId === runId)) return '该原版已有接替它的新版本，请签发最新版本。'
      const handoffs = [{ runId, at: new Date().toISOString(), note: note.trim() }, ...current.handoffs]
      return commit({ ...current, handoffs })
    },
    /**
     * 对一份未签发旧演算确认更正取舍。
     * - recompute：按当前（更正后）记录重算，追加一个独立修订版；原演算对象不改动。
     * - expire：仅把原版本标注为过期并保留全部原始数据。
     * 调用前页面必须先取得老师的明确确认。
     */
    dispose(runId: string, choice: DispositionChoice, reason: string) {
      if (current.role === 'reader') return '访客仅可查看已有结论。'
      const parent = current.runs.find(run => run.id === runId)
      if (!parent) return '这份演算记录已经不存在。'
      if (current.handoffs.some(handoff => handoff.runId === runId)) {
        return '该版本已签发，凭证与快照已冻结，不能再作更正处置。'
      }
      const note = reason.trim()
      const lineageId = parent.lineageId || parent.id

      if (choice === 'expire') {
        const expired: Snapshot = {
          ...parent,
          status: 'expired',
          expiredAt: new Date().toISOString(),
          expireReason: note || '安装参数更正后标记为过期，原版保留备查。',
        }
        return commit({ ...current, runs: current.runs.map(run => (run.id === runId ? expired : run)) })
      }

      // 重算路径：旧参数无法确认时拒绝补猜。
      if (parent.unreviewable || parent.inputs.some(input => !input.known)) {
        return '该演算存在无法确认的旧装配参数，已标为不可复核，不能重算；请将其标记为过期。'
      }

      const changes = diffRun(parent, current.items).changes
      // 仍在记录目录中的输入取更正后的当前值；已撤下但快照完整的输入沿用冻结值。
      const nextInputs: RunInput[] = parent.inputs.map(input => {
        const live = current.items.find(item => item.id === input.id)
        if (live) {
          return { id: live.id, name: live.name, group: live.group, note: live.note, values: { ...live.values }, known: true }
        }
        return { ...input, values: { ...input.values }, known: true }
      })
      const reconstructed: Item[] = nextInputs.map(input => ({
        id: input.id,
        name: input.name,
        group: input.group,
        note: input.note,
        values: { ...input.values },
      }))
      const parameterError = validateFields(controls, parent.parameters)
      if (parameterError) return parameterError
      let result: Result
      try {
        result = evaluate(reconstructed, parent.parameters)
      } catch {
        return '重算未完成，请检查更正后的记录和方案参数。'
      }

      const siblings = current.runs.filter(run => (run.lineageId || run.id) === lineageId)
      const version = siblings.reduce((max, run) => Math.max(max, run.version), parent.version) + 1
      const id = crypto.randomUUID()
      const at = new Date().toISOString()
      const correction: Correction = {
        lineageId,
        version,
        parentId: parent.id,
        action: 'recompute',
        reason: note || '夹柄安装角更正后，按新数据重算形成的独立版本。',
        at,
        changes,
      }
      const revision: Snapshot = {
        id,
        at,
        scenario: parent.scenario,
        parameters: { ...parent.parameters },
        inputs: nextInputs,
        result,
        lineageId,
        version,
        kind: 'revision',
        parentId: parent.id,
        status: 'draft',
        correction,
      }
      // 只追加新版本，不修改 parent 及任何历史演算。
      return commit({ ...current, runs: [revision, ...current.runs] })
    },
  }
}

export const workspace = createWorkspace()
