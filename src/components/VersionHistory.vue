<script setup lang="ts">
import { computed } from 'vue'
import { rowTime } from '../core/workspace'
import {
  displayStatus,
  diffRun,
  lineageGroups,
  statusMeta,
  versionLabel,
} from '../core/versioning'
import type { Handoff, Item, Snapshot } from '../core/types'

const props = defineProps<{
  runs: Snapshot[]
  handoffs: Handoff[]
  items: Item[]
  selectedId: string
}>()
const emit = defineEmits<{ select: [id: string] }>()

const groups = computed(() => lineageGroups(props.runs))
const handoffByRun = computed(() => new Map(props.handoffs.map(handoff => [handoff.runId, handoff])))

function statusOf(run: Snapshot) {
  return displayStatus(run, handoffByRun.value.get(run.id), props.runs)
}
function driftOf(run: Snapshot) {
  return diffRun(run, props.items)
}
function connectorLabel(current: Snapshot, next: Snapshot): string {
  if (next.correction?.action === 'recompute') return `按新数据重算 → 第 ${next.version} 版`
  if (current.status === 'expired') return '已标记过期'
  return '版本延续'
}
</script>

<template>
  <section class="panel version-history" data-testid="version-history">
    <h2>演算版本链</h2>
    <p class="panel-hint">
      同一更正脉络的<strong>原版</strong>、<strong>修订版</strong>与<strong>过期版</strong>独立保存、互不覆盖；
      已签发版本的参数与时间随凭证冻结。
    </p>
    <div class="lineage-list">
      <div v-for="(group, groupIndex) in groups" :key="group.lineageId" class="lineage" :data-testid="'lineage-' + groupIndex">
        <div class="lineage-head">
          <span class="lineage-index">脉络 {{ groupIndex + 1 }}</span>
          <strong class="lineage-scenario">{{ group.runs[0].scenario }}</strong>
          <small>{{ group.runs.length }} 个版本 · 编号 {{ group.lineageId.slice(0, 8) }}</small>
        </div>
        <ol class="version-chain">
          <li v-for="(run, index) in group.runs" :key="run.id" class="version-node">
            <button
              type="button"
              class="run-choice version-choice"
              :class="{ 'is-selected': run.id === selectedId }"
              :aria-pressed="run.id === selectedId"
              :data-run-id="run.id"
              data-testid="version-option"
              @click="emit('select', run.id)"
            >
              <span class="version-top">
                <span class="version-badge" :data-kind="run.kind">{{ versionLabel(run) }}</span>
                <span class="version-pills">
                  <StatusPill :tone="statusMeta[statusOf(run)].tone" :data-status="statusOf(run)">
                    {{ statusMeta[statusOf(run)].label }}
                  </StatusPill>
                  <StatusPill v-if="run.status === 'expired' && statusOf(run) !== 'expired'" tone="warn" data-status="expired">
                    已过期
                  </StatusPill>
                </span>
              </span>
              <strong class="version-scenario">{{ run.scenario }}</strong>
              <small>{{ rowTime(run.at) }} · {{ run.inputs.length }} 条装配输入</small>
              <span v-if="statusOf(run) === 'signed' && handoffByRun.get(run.id)" class="version-meta-line signed-line">
                签发于 {{ rowTime(handoffByRun.get(run.id)!.at) }}
              </span>
              <span
                v-else-if="statusOf(run) === 'current' && driftOf(run).changes.length"
                class="version-meta-line drift-line"
              >
                检测到 {{ driftOf(run).changes.length }} 处安装参数更正，待确认处置
              </span>
              <span v-else-if="run.unreviewable || run.inputs.some(input => !input.known)" class="version-meta-line unreviewable-line">
                引用记录已撤下且旧参数无法确认
              </span>
              <span v-else-if="driftOf(run).missing.length" class="version-meta-line missing-line">
                {{ driftOf(run).missing.length }} 条引用记录已撤下，装配参数以快照为准
              </span>
              <span v-if="run.correction?.action === 'recompute'" class="version-meta-line correction-line" :title="run.correction.reason">
                ↳ 基于第 {{ run.correction.version - 1 }} 版重算{{ run.correction.reason ? '：' + run.correction.reason : '' }}
              </span>
              <span v-if="run.status === 'expired'" class="version-meta-line expire-line" :title="run.expireReason">
                过期说明：{{ run.expireReason || '—' }}
              </span>
            </button>
            <div v-if="index < group.runs.length - 1" class="chain-connector" aria-hidden="true">
              <span class="chain-arrow">↓</span>
              <span class="chain-label">{{ connectorLabel(run, group.runs[index + 1]) }}</span>
            </div>
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>
