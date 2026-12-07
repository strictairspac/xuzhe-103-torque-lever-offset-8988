<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { formatFieldValue, versionLabel } from '../core/versioning'
import type { DispositionChoice, FieldChange, Snapshot } from '../core/types'

const props = defineProps<{
  run: Snapshot
  changes: FieldChange[]
  unreviewable: boolean
  error?: string
}>()
const emit = defineEmits<{
  close: []
  confirm: [choice: DispositionChoice, reason: string]
}>()

const reason = ref('')
const reasonInput = ref<HTMLTextAreaElement>()
let previous: HTMLElement | null = null

onMounted(() => {
  previous = document.activeElement as HTMLElement | null
  reasonInput.value?.focus()
})
onBeforeUnmount(() => { previous?.focus() })

function choose(choice: DispositionChoice) {
  if (choice === 'recompute' && props.unreviewable) return
  emit('confirm', choice, reason.value)
}
</script>

<template>
  <div class="edit-layer correction-layer" data-testid="correction-dialog" @keydown.esc="emit('close')" @click.self="emit('close')">
    <section class="correction-sheet" role="dialog" aria-modal="true" aria-labelledby="correction-dialog-title">
      <div class="editor-title">
        <h2 id="correction-dialog-title">确认历史演算的更正取舍</h2>
        <AppButton @click="emit('close')">关闭</AppButton>
      </div>

      <p class="dialog-intro">
        正在处置 <strong>{{ versionLabel(run) }}</strong>（{{ run.scenario }}）。
        记录更正不会自动改动任何演算；请选择下面一种处置方式，点击按钮即为明确确认。
      </p>

      <div v-if="changes.length" class="diff-list" data-testid="dialog-diff">
        <div v-for="change in changes" :key="change.recordId + change.field" class="diff-row">
          <span class="diff-name">{{ change.recordName }} · {{ change.label }}</span>
          <span class="mono diff-values">
            <del>{{ formatFieldValue(change.from, change.unit) }}</del>
            <span class="diff-arrow">→</span>
            <strong>{{ formatFieldValue(change.to, change.unit) }}</strong>
          </span>
        </div>
      </div>

      <p v-if="unreviewable" class="alert-box warn" data-testid="dialog-unreviewable">
        该版本存在无法确认的旧装配参数，按规则不补猜、不重算；只能标记为过期并保留原版。
      </p>

      <label class="field correction-reason-field">
        <span>处置说明（可选，会记入版本链）</span>
        <textarea ref="reasonInput" v-model="reason" rows="2" data-testid="correction-reason"
          placeholder="例如：安装夹角由 40° 更正为 30°，按课堂复核要求重算"></textarea>
      </label>

      <p v-if="error" class="feedback" role="alert" data-testid="correction-error">{{ error }}</p>

      <div class="choice-cards">
        <button type="button" class="choice-card choice-recompute" data-testid="dispose-recompute"
          :disabled="unreviewable" @click="choose('recompute')">
          <span class="choice-title">① 按新数据重算，形成独立新版本</span>
          <span class="choice-desc">
            以更正后的夹柄参数与原方案控制参数重新计算，生成第 {{ run.version + 1 }} 版修订演算；
            当前版本作为<strong>原版原样保留</strong>，可在版本链中对照与追溯。
          </span>
          <StatusPill tone="good">追加新版本 · 不改原版</StatusPill>
        </button>

        <button type="button" class="choice-card choice-expire" data-testid="dispose-expire" @click="choose('expire')">
          <span class="choice-title">② 标记为过期，保留原版</span>
          <span class="choice-desc">
            不重新计算；把当前版本标注为<strong>已过期</strong>，其装配参数、计算结果与演算时间全部保留，
            页面仍可查看与导出历史内容（不能再签发）。
          </span>
          <StatusPill tone="warn">标注过期 · 原版留存</StatusPill>
        </button>
      </div>

      <p class="dialog-foot">在点击任一处置按钮之前，原版演算的任何字段都不会被修改。</p>
    </section>
  </div>
</template>
