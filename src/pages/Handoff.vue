<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff } from '../core/exports'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { diffRun, displayStatus, signBlockedReason, signable, statusMeta } from '../core/versioning'
import ResultPanel from '../components/ResultPanel.vue'
import SectionHead from '../components/SectionHead.vue'
import VersionHistory from '../components/VersionHistory.vue'
import RunSnapshot from '../components/RunSnapshot.vue'
import CorrectionPanel from '../components/CorrectionPanel.vue'
import CorrectionDialog from '../components/CorrectionDialog.vue'
import type { DispositionChoice } from '../core/types'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const dialogOpen = ref(false)
const dialogError = ref('')

const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const drift = computed(() => (run.value ? diffRun(run.value, app.state.items) : null))
const canSign = computed(() => Boolean(run.value) && signable(run.value!, signed.value, app.state.runs))
const status = computed(() => run.value ? displayStatus(run.value, signed.value, app.state.runs) : 'current')
const signHint = computed(() =>
  run.value ? signBlockedReason(run.value, signed.value, app.state.runs, app.state.role) : '',
)
const showCorrection = computed(() =>
  Boolean(run.value && !signed.value && drift.value &&
    run.value.status !== 'expired' &&
    !app.state.runs.some(child => child.parentId === run.value!.id) &&
    (drift.value.changes.length > 0 || run.value.unreviewable || drift.value.unresolved.length > 0)),
)

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
  dialogError.value = ''
}
function openDialog() {
  dialogError.value = ''
  dialogOpen.value = true
}
function submitSign() {
  if (!run.value) return
  error.value = workspace.sign(run.value.id, note.value)
  if (!error.value) note.value = ''
}
function onDispose(choice: DispositionChoice, reason: string) {
  if (!run.value) return
  const parentId = run.value.id
  const message = workspace.dispose(parentId, choice, reason)
  if (message) {
    dialogError.value = message
    return
  }
  dialogOpen.value = false
  dialogError.value = ''
  error.value = ''
  if (choice === 'recompute') {
    // 选中刚生成的独立修订版，方便老师继续核对与签发。
    const revision = app.state.runs.find(item => item.parentId === parentId)
    if (revision) selected.value = revision.id
  }
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="核对版本链与冻结快照：更正记录后选择重算新版本或标记过期，复核签发并导出凭证。" />
    <div v-if="run" class="work-grid handoff-grid">
      <div class="result-stack handoff-left">
        <VersionHistory
          :runs="app.state.runs"
          :handoffs="app.state.handoffs"
          :items="app.state.items"
          :selected-id="run.id"
          @select="choose"
        />
        <CorrectionPanel
          v-if="showCorrection && drift"
          :run="run"
          :changes="drift.changes"
          :unresolved-count="drift.unresolved.length"
          :missing-count="drift.missing.length"
          :role="app.state.role"
          @open="openDialog"
        />
        <section class="panel credential-panel" data-testid="credential-panel">
          <div class="actions">
            <h2>交接凭证</h2>
            <span class="credential-badges">
              <StatusPill :tone="statusMeta[status].tone">{{ statusMeta[status].label }}</StatusPill>
              <StatusPill v-if="run.status === 'expired' && status !== 'expired'" tone="warn">已过期</StatusPill>
            </span>
          </div>
          <p v-if="signed" class="signed-note" data-testid="signed-note">
            {{ signed.note }}<br /><small>签发时间 {{ rowTime(signed.at) }}</small>
          </p>
          <template v-else>
            <label class="field"><span>交接说明</span>
              <textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer' || !canSign"
                placeholder="由复核员填写复核结论与交付说明" /></label>
            <p v-if="signHint" class="role-hint" data-testid="sign-hint">{{ signHint }}</p>
            <div class="actions action-row">
              <AppButton primary data-testid="sign-button" :disabled="!canSign" @click="submitSign">
                {{ meta.handoff }}
              </AppButton>
              <AppButton secondary data-testid="open-disposition" :disabled="app.state.role === 'reader'" @click="openDialog">
                更正处置（重算 / 过期）
              </AppButton>
            </div>
          </template>
          <div class="actions action-row">
            <AppButton data-testid="export-button" :disabled="!signed || app.state.role === 'reader'"
              @click="exportHandoff(run, signed)">导出凭证 JSON</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert" data-testid="handoff-error">{{ error }}</p>
          <p class="freeze-note">
            已签发凭证与导出文件按签发当时的装配参数、计算结果和签发时间还原；
            后续安装角更正或记录撤下均不影响已签发内容。每版最多签发一次。
          </p>
        </section>
      </div>
      <div class="result-stack handoff-right">
        <RunSnapshot :run="run" :handoff="signed" :runs="app.state.runs" />
        <ResultPanel :result="run.result" />
      </div>
    </div>
    <section v-else class="empty">
      暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink>
    </section>

    <CorrectionDialog
      v-if="dialogOpen && run && drift"
      :run="run"
      :changes="drift.changes"
      :unreviewable="Boolean(run.unreviewable || drift.unresolved.length)"
      :error="dialogError"
      @close="dialogOpen = false"
      @confirm="onDispose"
    />
  </main>
</template>
