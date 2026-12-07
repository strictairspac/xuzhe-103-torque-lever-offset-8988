<script setup lang="ts">
import { computed } from 'vue'
import { meta } from '../core/workspace'
import { evaluate } from '../domain/analysis'
import { scenarios } from '../domain/controls'
import { useWorkspace } from '../store'
import PlotPanel from '../components/PlotPanel.vue'

const app = useWorkspace()
const current = computed(() => app.state.runs[0]?.result ?? evaluate(app.state.items, scenarios[0].values))
const attention = computed(() => {
  const signed = new Set(app.state.handoffs.map(handoff => handoff.runId))
  const expired = app.state.runs.filter(run => run.status === 'expired').length
  const unreviewable = app.state.runs.filter(run => !signed.has(run.id) && (run.unreviewable || run.inputs.some(input => !input.known))).length
  return { expired, unreviewable }
})
</script>

<template>
  <main>
    <section class="hero">
      <div class="hero-copy">
        <span class="hero-kicker">{{ meta.direction }}</span>
        <h1>{{ meta.title.split('·').at(-1) }}</h1><p>{{ meta.intro }}</p>
        <div class="actions"><RouterLink class="app-link" to="/workbench">{{ meta.modules[2] }} →</RouterLink><RouterLink to="/records">{{ meta.modules[1] }}</RouterLink></div>
      </div>
      <div class="hero-figure"><PlotPanel :plot="current.plot" /></div>
    </section>
    <div class="overview-grid">
      <section class="panel"><h2>今日工作</h2><p>{{ meta.scenario }}</p><ol class="inline-list"><li v-for="step in meta.playbook.slice(0, 3)" :key="step">{{ step }}</li></ol></section>
      <section class="panel"><h2>工作区进度</h2><p>{{ app.state.items.length }} 条{{ meta.unit }} · {{ app.state.runs.length }} 份演算版本 · {{ app.state.handoffs.length }} 份已签发交接凭证</p>
        <p v-if="attention.unreviewable || attention.expired" class="overview-attention">
          <StatusPill v-if="attention.unreviewable" tone="warn">{{ attention.unreviewable }} 份不可复核</StatusPill>
          <StatusPill v-if="attention.expired" tone="warn">{{ attention.expired }} 份已过期</StatusPill>
        </p>
        <RouterLink class="app-link" to="/handoff">查看{{ meta.modules[3] }}</RouterLink>
      </section>
    </div>
  </main>
</template>
