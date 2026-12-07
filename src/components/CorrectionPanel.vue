<script setup lang="ts">
import { formatFieldValue } from '../core/versioning'
import type { FieldChange, Role, Snapshot } from '../core/types'

defineProps<{
  run: Snapshot
  changes: FieldChange[]
  unresolvedCount: number
  missingCount?: number
  role: Role
}>()
const emit = defineEmits<{ open: [] }>()
</script>

<template>
  <section class="panel correction-panel" data-testid="correction-panel">
    <div class="actions correction-head">
      <h2>更正处置</h2>
      <StatusPill v-if="run.unreviewable || unresolvedCount" tone="warn">不可复核</StatusPill>
      <StatusPill v-else-if="changes.length" tone="warn">参数已更正 · 待取舍</StatusPill>
      <StatusPill v-else tone="neutral">版本处置</StatusPill>
    </div>
    <p>
      夹柄安装角更新后，历史演算<strong>不会被自动改写</strong>。请老师确认取舍：
      按新数据重算并形成独立新版本，或标记为过期但保留原版。确认前原版保持不动。
    </p>
    <ul v-if="changes.length" class="change-list" data-testid="detected-changes">
      <li v-for="change in changes" :key="change.recordId + change.field" class="change-row">
        <span class="change-name">{{ change.recordName }} · {{ change.label }}</span>
        <span class="mono diff-values">
          <del data-testid="change-from">{{ formatFieldValue(change.from, change.unit) }}</del>
          <span class="diff-arrow">→</span>
          <strong data-testid="change-to">{{ formatFieldValue(change.to, change.unit) }}</strong>
        </span>
      </li>
    </ul>
    <p v-if="run.unreviewable || unresolvedCount" class="alert-box warn">
      本版引用的夹柄记录已撤下，且旧演算未保存当时装配参数，无法确认旧值；
      系统不会补猜参数。可将本版标记为<strong>过期（不可复核）</strong>，交付请改用可复核的新版本或已签发凭证。
    </p>
    <p v-else-if="missingCount" class="alert-box">
      有 {{ missingCount }} 条引用记录已从记录目录撤下，但其装配参数已完整保存在本版快照中，仍可复核；
      重算时这些记录沿用快照参数，不会补猜当前目录之外的数据。
    </p>
    <div class="actions action-row">
      <AppButton primary data-testid="open-correction" :disabled="role === 'reader'" @click="emit('open')">
        确认更正取舍
      </AppButton>
      <RouterLink class="app-link" to="/records">前往夹柄记录核对</RouterLink>
    </div>
    <p v-if="role === 'reader'" class="role-hint">访客身份仅可查看，不能处置演算版本。</p>
  </section>
</template>
