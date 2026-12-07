<script setup lang="ts">
import { computed, ref } from 'vue'
import { meta } from '../core/workspace'
import { groupNames, matchingRecords } from '../core/records'
import { emptyRecord } from '../core/validation'
import { diffRun } from '../core/versioning'
import type { Item } from '../core/types'
import { fields } from '../domain/records'
import { useWorkspace, workspace } from '../store'
import SectionHead from '../components/SectionHead.vue'
import RecordTable from '../components/RecordTable.vue'
import RecordEditor from '../components/RecordEditor.vue'

const app = useWorkspace()
const query = ref('')
const group = ref('')
const edited = ref<Item>()
const notice = ref('')
const editable = computed(() => app.state.role === 'operator')
const visible = computed(() => matchingRecords(app.state.items, query.value, group.value))

function saveRecord(item: Item): string {
  const message = workspace.save(item)
  if (message) return message
  const handoffRunIds = new Set(app.state.handoffs.map(handoff => handoff.runId))
  const affected = app.state.runs.filter(run =>
    !handoffRunIds.has(run.id) &&
    diffRun(run, app.state.items).changes.some(change => change.recordId === item.id),
  )
  notice.value = affected.length
    ? `记录「${item.name}」已保存。有 ${affected.length} 份未签发演算仍保留更正前的冻结参数，它们不会被自动改写；请到「${meta.modules[3]}」确认重算为独立新版本或标记过期。`
    : `记录「${item.name}」已保存。历史演算均保留各自的当时快照，不受本次编辑影响。`
  return ''
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[1]" hint="筛选本批资料。每次演算都会冻结这里记录的装配参数。">
      <AppButton v-if="editable" primary @click="edited = emptyRecord(fields)">新增记录</AppButton>
    </SectionHead>
    <div v-if="notice" class="record-notice" role="status" data-testid="record-saved-notice">
      <span>{{ notice }}</span>
      <RouterLink class="app-link" to="/handoff">前往{{ meta.modules[3] }} →</RouterLink>
      <button type="button" class="notice-close" aria-label="关闭提示" @click="notice = ''">×</button>
    </div>
    <section class="panel">
      <div class="filters">
        <label class="field"><span>搜索记录</span><input v-model="query" type="search" placeholder="名称、分组、备注或字段值" /></label>
        <label class="field"><span>分组</span><select v-model="group"><option value="">全部分组</option>
          <option v-for="name in groupNames(app.state.items)" :key="name">{{ name }}</option></select>
        </label>
        <small>{{ visible.length }} / {{ app.state.items.length }} 条</small>
      </div>
      <RecordTable :items="visible" :fields="fields" :editable="editable" @edit="edited = $event" />
    </section>
    <RecordEditor v-if="edited && editable" :source="edited" :on-save="saveRecord" :on-remove="workspace.remove" @close="edited = undefined" />
  </main>
</template>
