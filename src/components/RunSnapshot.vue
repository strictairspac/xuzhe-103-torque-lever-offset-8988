<script setup lang="ts">
import { computed } from 'vue'
import { controls } from '../domain/controls'
import { rowTime } from '../core/workspace'
import { fieldUnit, formatFieldValue, versionLabel } from '../core/versioning'
import type { Handoff, Snapshot } from '../core/types'

const props = defineProps<{ run: Snapshot; handoff?: Handoff; runs?: Snapshot[] }>()

const childRevision = computed(() => props.runs?.find(run => run.parentId === props.run.id))
const controlRows = computed(() =>
  controls.map(field => ({
    key: field.key,
    label: field.label,
    unit: field.unit ?? '',
    value: props.run.parameters[field.key] ?? '—',
  })),
)

const recordFields = [
  { key: 'arm', label: '基准力臂' },
  { key: 'extension', label: '延长柄中心距' },
  { key: 'angle', label: '安装夹角' },
] as const

function cellValue(input: Snapshot['inputs'][number], key: string): string {
  if (!input.known) return '不可确认'
  const value = input.values[key]
  if (value === undefined || value === '') return '—'
  return formatFieldValue(value, fieldUnit(key))
}

const correctionChanges = computed(() => props.run.correction?.changes ?? [])
</script>

<template>
  <section class="panel snapshot-panel" data-testid="run-snapshot">
    <div class="snapshot-head">
      <h2>版本参数快照</h2>
      <span class="snapshot-badges">
        <StatusPill v-if="handoff" tone="good">已签发·凭证冻结</StatusPill>
        <StatusPill v-if="run.status === 'expired'" tone="warn">已过期·原版保留</StatusPill>
        <StatusPill v-if="run.unreviewable" tone="warn">不可复核</StatusPill>
        <StatusPill v-if="childRevision" tone="neutral">已由第 {{ childRevision.version }} 版接替</StatusPill>
        <StatusPill v-if="!handoff && run.status !== 'expired' && !run.unreviewable && !childRevision" tone="neutral">
          {{ versionLabel(run) }}
        </StatusPill>
      </span>
    </div>
    <p v-if="childRevision" class="snapshot-successor">
      本原版已由第 {{ childRevision.version }} 版修订演算（{{ childRevision.scenario }}）接替；原版参数与结果原样保留，可在左侧版本链中切换查看。
    </p>
    <dl class="snapshot-meta">
      <div><dt>版本</dt><dd>{{ versionLabel(run) }}<small>脉络 {{ run.lineageId.slice(0, 8) }}</small></dd></div>
      <div><dt>演算时间</dt><dd>{{ rowTime(run.at) }}</dd></div>
      <div v-if="handoff"><dt>签发时间</dt><dd class="signed-time">{{ rowTime(handoff.at) }}</dd></div>
    </dl>

    <h3 class="snapshot-subhead">方案控制参数（演算时）</h3>
    <table class="snapshot-table" data-testid="control-parameters">
      <thead><tr><th scope="col">参数</th><th scope="col">冻结值</th></tr></thead>
      <tbody>
        <tr v-for="row in controlRows" :key="row.key">
          <th scope="row">{{ row.label }}</th>
          <td class="mono">{{ row.value }}{{ row.unit && row.value !== '—' ? ' ' + row.unit : '' }}</td>
        </tr>
      </tbody>
    </table>

    <h3 class="snapshot-subhead">夹柄装配参数（演算时冻结）</h3>
    <div class="table-scroll">
      <table class="snapshot-table assembly-table" data-testid="assembly-snapshot">
        <thead>
          <tr>
            <th scope="col">夹柄记录</th><th scope="col">分组</th>
            <th v-for="field in recordFields" :key="field.key" scope="col">{{ field.label }}</th>
            <th scope="col">快照状态</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="input in run.inputs" :key="input.id || input.name" :class="{ 'row-unreviewable': !input.known }">
            <th scope="row">{{ input.name }}<small v-if="input.id" class="record-id"> · {{ input.id }}</small></th>
            <td>{{ input.group || '—' }}</td>
            <td v-for="field in recordFields" :key="field.key" class="mono">{{ cellValue(input, field.key) }}</td>
            <td>
              <StatusPill :tone="input.known ? 'good' : 'warn'">{{ input.known ? '参数已冻结' : '参数不可确认' }}</StatusPill>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="snapshot-footnote">
      以上为该版本演算当时保存的参数；之后在「夹柄记录」中更正安装角或撤下记录，都不会改写本快照。
    </p>

    <div v-if="handoff" class="handoff-record" data-testid="handoff-record">
      <h3 class="snapshot-subhead">签发凭证</h3>
      <p class="signed-note">{{ handoff.note }}<br /><small>签发时间：{{ rowTime(handoff.at) }}</small></p>
    </div>

    <div v-if="run.correction" class="correction-record" data-testid="correction-record">
      <h3 class="snapshot-subhead">更正来源（{{ run.correction.action === 'recompute' ? '重算新版本' : '标记过期' }}）</h3>
      <p class="correction-reason">{{ run.correction.reason }}<br /><small>处置时间：{{ rowTime(run.correction.at) }}</small></p>
      <ul v-if="correctionChanges.length" class="change-list compact">
        <li v-for="change in correctionChanges" :key="change.recordId + change.field">
          <span>{{ change.recordName }} · {{ change.label }}</span>
          <span class="mono diff-values">
            <del>{{ formatFieldValue(change.from, change.unit) }}</del>
            → <strong>{{ formatFieldValue(change.to, change.unit) }}</strong>
          </span>
        </li>
      </ul>
    </div>

    <div v-if="run.status === 'expired'" class="expire-record" data-testid="expire-record">
      <h3 class="snapshot-subhead">过期记录</h3>
      <p class="correction-reason">{{ run.expireReason || '本版本已标记过期，原始内容保留。' }}<br />
        <small v-if="run.expiredAt">标记时间：{{ rowTime(run.expiredAt) }}</small></p>
    </div>

    <div v-if="run.unreviewable && run.unreviewableReason" class="alert-box warn" data-testid="unreviewable-reason">
      <strong>不可复核：</strong>{{ run.unreviewableReason }}。按规则不补猜旧参数，本版本不可重算、不可签发。
    </div>
  </section>
</template>
