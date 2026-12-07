import { meta } from './workspace'
import { fieldLabel, fieldUnit, formatFieldValue } from './versioning'
import type { Handoff, Snapshot } from './types'

export function buildCertificate(run: Snapshot, handoff?: Handoff) {
  return {
    document: '矩尺课堂·课堂实验单交接凭证',
    workspace: meta.title,
    scenario: run.scenario,
    version: {
      lineageId: run.lineageId,
      version: run.version,
      kind: run.kind,
      parentId: run.parentId ?? null,
    },
    // 签发时刻冻结的方案控制参数
    controlParameters: Object.fromEntries(
      Object.entries(run.parameters).map(([key, value]) => [key, { label: fieldLabel(key), value }]),
    ),
    // 签发时刻冻结的装配参数（每条夹柄记录的完整字段）
    assembly: run.inputs.map(input => ({
      recordId: input.id,
      name: input.name,
      group: input.group,
      reviewable: input.known,
      parameters: Object.fromEntries(
        ['arm', 'extension', 'angle'].map(key => [
          key,
          { label: fieldLabel(key), unit: fieldUnit(key) ?? '', value: input.values[key] ?? null },
        ]),
      ),
      displayed: Object.entries(input.values)
        .map(([key, value]) => `${fieldLabel(key)} ${formatFieldValue(value, fieldUnit(key))}`)
        .join('，'),
    })),
    result: run.result,
    snapshotAt: run.at,
    issuedAt: handoff?.at ?? null,
    handoffNote: handoff?.note ?? null,
  }
}

export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  // run 与 handoff 原样导出（含冻结快照、版本脉络与签发时间），
  // certificate 提供便于复核的显式还原结构；后续记录更正不影响此文件。
  const payload = {
    format: 'juchi-classroom-handoff/v2',
    workspace: meta.title,
    exportedAt: new Date().toISOString(),
    certificate: buildCertificate(run, handoff),
    run,
    handoff: handoff ?? null,
  }
  const text = JSON.stringify(payload, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: meta.slug + '-' + run.id.slice(0, 8) + '-v' + run.version + '.json',
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
