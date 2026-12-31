<script setup lang="ts">
useHead({
  title: 'Rust Migration Progress',
  meta: [{ name: 'description', content: 'Progress dashboard for the JobAutomationApplied Rust migration.' }],
})

const branch = 'migration/rust-offline-pilot'
const latestCommit = '2d76a855'
interface LiveService { key: string; label: string; state: string; alwaysOn: boolean; runs?: number; memoryMb?: number }
interface LiveHost { host: string; observedAt: string; services: LiveService[] }
interface Activity { id: string; at: string; host: string; level: 'info' | 'success' | 'warning' | 'error'; message: string }
const { data: live, refresh: refreshLive } = await useFetch<{ generatedAt: string; hosts: LiveHost[]; activity: Activity[] }>('/api/rust-migration/status', { default: () => ({ generatedAt: '', hosts: [], activity: [] }) })
let refreshTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => { refreshTimer = setInterval(() => refreshLive(), 10000) })
onUnmounted(() => { if (refreshTimer) clearInterval(refreshTimer) })
const updatedAt = computed(() => live.value?.hosts.length ? new Date(Math.max(...live.value.hosts.map(host => Date.parse(host.observedAt)))).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }) + ' WIB' : 'Awaiting host heartbeat')
const liveServices = computed(() => live.value?.hosts.flatMap(host => host.services) ?? [])
const liveRunning = computed(() => liveServices.value.filter(service => ['online', 'running'].includes(service.state)).length)
const liveStale = computed(() => live.value?.hosts.filter(host => Date.now() - Date.parse(host.observedAt) > 15 * 60 * 1000).length ?? 0)
const stateLabel = (service: LiveService) => service.state === 'missing' ? 'missing' : service.state === 'not_run' ? 'idle' : service.state
const ageLabel = (value: string) => { const minutes = Math.max(0, Math.round((Date.now() - Date.parse(value)) / 60000)); return minutes < 1 ? 'just now' : `${minutes}m ago` }
const activity = computed(() => [...(live.value?.activity ?? [])].reverse().slice(0, 40))
const activityTime = (value: string) => new Date(value).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' })

const workflows = [
  { name: 'RemoteYeah', status: 'In progress', detail: 'Rust discovery, scoring and recovery foundation complete. Live production remains TypeScript.', done: 82, files: { done: ['src/workflows/remoteyeah/listing.rs', 'src/workflows/remoteyeah/posting.rs', 'src/workflows/remoteyeah/evaluation.rs', 'src/workflows/remoteyeah/ledger.rs', 'src/workflows/remoteyeah/report.rs'], pending: ['src/main.rs live runner', 'native profile-store handoff', 'prepaid AI verification', 'production schedule cutover'] } },
  { name: 'Content review', status: 'Foundation started', detail: 'Rust content-domain primitives are implemented. External side effects remain disabled.', done: 15, files: { done: ['src/content.rs', 'src/lib.rs content module'], pending: ['shared/src/content/catalog.ts', 'shared/src/content/generate.ts', 'shared/src/content/generator.ts', 'shared/src/content/store.ts', 'shared/src/content/publish.ts', 'Notion and Discord adapters'] } },
  { name: 'Authority research', status: 'Not started', detail: 'Current TypeScript workflow remains active.', done: 0, files: { done: [], pending: ['shared/src/content/authorities.ts', 'shared/src/content/authority-research.ts', 'shared/src/content/research.ts', 'Rust authority adapter'] } },
  { name: 'LinkedIn', status: 'Not started', detail: 'Current scouts and feed jobs remain active.', done: 0, files: { done: [], pending: ['shared/src/core/linkedin/', 'runners/linkedin-easy/', 'runners/linkedin-ext/', 'runners/feed/', 'Rust LinkedIn browser adapters'] } },
  { name: 'Threads', status: 'Not started', detail: 'Read-only hiring discovery remains TypeScript.', done: 0, files: { done: [], pending: ['shared/src/core/threads/', 'runners/threads/', 'Rust Threads evidence workflow'] } },
  { name: 'BOI', status: 'Not started', detail: 'Bounded collector and research workflow remain TypeScript.', done: 0, files: { done: [], pending: ['shared/src/core/boi/', 'runners/boi/', 'Rust BOI collector and research workflow'] } },
  { name: 'Email triage', status: 'Not started', detail: 'Approval-gated Microsoft Graph workflow remains TypeScript.', done: 0, files: { done: [], pending: ['shared/src/email/', 'runners/bot/', 'Rust Graph and outbound validation adapters'] } },
  { name: 'Instagram content', status: 'Not started', detail: 'Carousel, Story and brand Threads publishing remain TypeScript.', done: 0, files: { done: [], pending: ['shared/src/instagram/', 'runners/instagram-content/', 'Rust media and publication ledgers'] } },
]

const completed = [
  'Rust migration plan and staged cutover gates',
  'RemoteYeah native Rustwright browser acceptance',
  'RemoteYeah scoring parity and disposable PostgreSQL recovery',
  'Rust content-domain primitives and validation tests',
  'Mac mini synthetic Rust self-check at 06:45 WIB',
]

const pending = [
  'Content PostgreSQL repository and immutable draft state',
  'Native profile and career-evidence loader',
  'Shared AI gateway budget enforcement',
  'Notion, Discord and LinkedIn content adapters',
  'Per-workflow shadow runs and production cutovers',
]

const total = workflows.reduce((sum, workflow) => sum + workflow.done, 0)
const overall = Math.round(total / workflows.length)
</script>

<template>
  <div class="migration-root">
    <main class="migration-page">
      <header class="hero">
        <p class="eyebrow">JobAutomationApplied · Rust migration</p>
        <div class="hero-row">
          <div>
            <h1>Migration control room</h1>
            <p class="lede">Current state of what has moved to Rust, what is being verified, and what still runs on TypeScript.</p>
          </div>
          <span class="live-pill"><i /> TypeScript production preserved</span>
        </div>
        <div class="meta">
          <span>Live observation {{ updatedAt }}</span>
          <span>Branch <b>{{ branch }}</b></span>
          <span>Latest commit <b>{{ latestCommit }}</b></span>
        </div>
      </header>

      <section class="summary-grid" aria-label="Migration summary">
        <article class="summary-card accent"><span>Overall progress</span><strong>{{ overall }}%</strong><small>Weighted workflow estimate</small></article>
        <article class="summary-card"><span>Workflows tracked</span><strong>{{ workflows.length }}</strong><small>One migration lane per workflow</small></article>
        <article class="summary-card"><span>Rust tests</span><strong>10</strong><small>Passing on latest foundation check</small></article>
        <article class="summary-card"><span>Live processes</span><strong>{{ liveRunning }}</strong><small>{{ liveStale ? `${liveStale} host heartbeat${liveStale > 1 ? 's' : ''} stale` : 'Last host observations are fresh' }}</small></article>
      </section>

      <section class="live-section">
        <div class="section-head live-head">
          <div>
            <p class="eyebrow">Live host status</p>
            <h2>What is running now</h2>
          </div>
          <span class="refresh-note">Read-only · refresh for a new snapshot</span>
        </div>
        <div v-if="!live?.hosts.length" class="empty-live">No host heartbeat received yet. The dashboard will populate after the operations monitor publishes its next snapshot.</div>
        <div v-for="host in live?.hosts" :key="host.host" class="host-card">
          <div class="host-heading">
            <div>
              <strong>{{ host.host }}</strong>
              <small>Observed {{ ageLabel(host.observedAt) }}</small>
            </div>
            <span :class="['host-pill', Date.now() - Date.parse(host.observedAt) > 900000 ? 'stale' : 'fresh']">{{ Date.now() - Date.parse(host.observedAt) > 900000 ? 'stale' : 'fresh' }}</span>
          </div>
          <div class="service-grid">
            <div v-for="service in host.services" :key="service.key" class="service-card">
              <span :class="['service-light', ['online', 'running'].includes(service.state) ? 'up' : service.state === 'missing' ? 'bad' : 'idle']" />
              <div>
                <strong>{{ service.label }}</strong>
                <small>{{ stateLabel(service) }}<template v-if="service.runs !== undefined"> · runs {{ service.runs }}</template><template v-if="service.memoryMb"> · {{ service.memoryMb }} MB</template></small>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="activity-panel">
        <div class="section-head live-head">
          <div>
            <p class="eyebrow">Live activity</p>
            <h2>Runner event stream</h2>
          </div>
          <span class="refresh-note">Auto-refreshes every 10 seconds</span>
        </div>
        <div class="terminal" aria-live="polite">
          <div v-if="!activity.length" class="terminal-empty">Waiting for the first host event...</div>
          <div v-for="event in activity" :key="event.id" class="terminal-line">
            <span class="terminal-time">{{ activityTime(event.at) }}</span>
            <span :class="['terminal-level', event.level]">{{ event.level }}</span>
            <span class="terminal-host">{{ event.host }}</span>
            <span class="terminal-message">{{ event.message }}</span>
          </div>
        </div>
      </section>

      <section class="notice">
        <span class="notice-mark">i</span>
        <div>
          <strong>Current operating rule</strong>
          <p>Rust runs verification and synthetic checks. Live production schedules remain on TypeScript until each workflow passes its own side-effect, reconciliation and rollback gates.</p>
        </div>
      </section>

      <section class="section-head">
        <div>
          <p class="eyebrow">Workflow status</p>
          <h2>What is done and what remains</h2>
        </div>
        <span class="legend"><i class="dot done" /> Rust work <i class="dot pending" /> Pending</span>
      </section>

      <section class="workflow-list">
        <details v-for="workflow in workflows" :key="workflow.name" class="workflow" :open="workflow.name === 'RemoteYeah' || workflow.name === 'Content review'">
          <summary>
            <span class="workflow-name"><span class="status-dot" :class="workflow.done ? 'active' : ''" />{{ workflow.name }}</span>
            <span class="status-text">{{ workflow.status }}</span>
            <span class="progress"><span :style="{ width: `${workflow.done}%` }" /></span>
            <b>{{ workflow.done }}%</b>
            <span class="chevron">⌄</span>
          </summary>
          <div class="workflow-body">
            <p>{{ workflow.detail }}</p>
            <div class="file-columns">
              <div>
                <h3>Done</h3>
                <ul>
                  <li v-for="file in workflow.files.done" :key="file"><span class="check">✓</span><code>{{ file }}</code></li>
                  <li v-if="!workflow.files.done.length" class="muted">No Rust files yet</li>
                </ul>
              </div>
              <div>
                <h3>Pending</h3>
                <ul>
                  <li v-for="file in workflow.files.pending" :key="file"><span class="dash">·</span><code>{{ file }}</code></li>
                </ul>
              </div>
            </div>
          </div>
        </details>
      </section>

      <section class="columns">
        <article class="panel">
          <p class="eyebrow">Completed</p>
          <h2>Milestones</h2>
          <ul class="milestones"><li v-for="item in completed" :key="item"><span>✓</span>{{ item }}</li></ul>
        </article>
        <article class="panel">
          <p class="eyebrow">Next</p>
          <h2>Upcoming gates</h2>
          <ul class="milestones next"><li v-for="item in pending" :key="item"><span>→</span>{{ item }}</li></ul>
        </article>
      </section>

      <footer>
        <span>Source: <code>plans/full-rust-migration.md</code></span>
        <a href="https://github.com/pranahonk/JobAutomationApplied/tree/migration/rust-offline-pilot" target="_blank" rel="noopener">View migration branch</a>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.migration-root {
  min-height: 100vh;
  background: #141415;
  color: #ededed;
  font-family: 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, sans-serif;
}
.migration-page {
  max-width: 1152px;
  margin: 0 auto;
  padding: 48px 24px 80px;
}
.hero {
  border-bottom: 1px solid rgba(237, 237, 237, 0.08);
  padding-bottom: 32px;
}
.eyebrow {
  color: #85858b;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 12px;
  font-weight: 400;
  letter-spacing: 0;
  margin: 0 0 8px;
}
.hero-row {
  display: flex;
  justify-content: space-between;
  gap: 24px;
  align-items: flex-start;
}
h1 {
  font-size: clamp(28px, 4vw, 40px);
  letter-spacing: -0.02em;
  line-height: 1.1;
  font-weight: 500;
  margin: 0 0 12px;
  color: #ededed;
}
.lede {
  color: #a1a1a6;
  font-size: 16px;
  line-height: 1.55;
  max-width: 600px;
  margin: 0;
}
.live-pill {
  border: 1px solid rgba(237, 237, 237, 0.12);
  color: #4cc38a;
  background: #19191b;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-weight: 400;
  white-space: nowrap;
}
.live-pill i {
  display: inline-block;
  width: 6px;
  height: 6px;
  background: #4cc38a;
  border-radius: 50%;
  margin-right: 8px;
  vertical-align: middle;
}
.meta {
  display: flex;
  gap: 20px;
  color: #85858b;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  margin-top: 24px;
  font-variant-numeric: tabular-nums;
}
.meta b, code {
  color: #ededed;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-weight: 400;
  font-size: 12px;
}
.summary-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin: 24px 0;
}
.summary-card, .panel {
  background: #19191b;
  border: 1px solid rgba(237, 237, 237, 0.08);
  border-radius: 12px;
  padding: 20px;
}
.summary-card span, .summary-card small {
  display: block;
  color: #85858b;
  font-size: 12px;
}
.summary-card strong {
  display: block;
  color: #ededed;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 28px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
  margin: 8px 0 4px;
}
.summary-card.accent {
  border-color: rgba(96, 165, 250, 0.4);
}
.summary-card.accent strong {
  color: #60a5fa;
}
.notice {
  display: flex;
  gap: 12px;
  background: #19191b;
  border: 1px solid rgba(237, 237, 237, 0.08);
  border-left: 2px solid #60a5fa;
  border-radius: 8px;
  padding: 16px 20px;
  color: #a1a1a6;
  margin-top: 32px;
}
.notice-mark {
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  flex: none;
  border: 1px solid rgba(96, 165, 250, 0.5);
  border-radius: 50%;
  color: #60a5fa;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 11px;
}
.notice strong {
  color: #ededed;
  font-weight: 500;
  font-size: 14px;
}
.notice p {
  margin: 4px 0 0;
  line-height: 1.5;
  font-size: 14px;
}
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  margin: 48px 0 16px;
}
.section-head h2, .panel h2 {
  margin: 0;
  color: #ededed;
  font-size: 20px;
  font-weight: 500;
  letter-spacing: -0.01em;
}
.legend {
  color: #85858b;
  font-size: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  display: inline-block;
  margin-left: 12px;
}
.dot:first-child { margin-left: 0; }
.dot.done { background: #60a5fa; }
.dot.pending { background: #52525b; }
.workflow-list {
  display: grid;
  gap: 8px;
}
.workflow {
  background: #19191b;
  border: 1px solid rgba(237, 237, 237, 0.08);
  border-radius: 12px;
  overflow: hidden;
}
.workflow summary {
  display: grid;
  grid-template-columns: 1.2fr 1fr minmax(120px, 2fr) 48px 20px;
  gap: 16px;
  align-items: center;
  padding: 16px 20px;
  cursor: pointer;
  list-style: none;
}
.workflow summary::-webkit-details-marker { display: none; }
.workflow-name {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #ededed;
  font-size: 14px;
  font-weight: 500;
}
.status-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #52525b;
}
.status-dot.active { background: #60a5fa; }
.status-text { color: #a1a1a6; font-size: 13px; }
.progress {
  height: 4px;
  background: #232325;
  border-radius: 4px;
  overflow: hidden;
}
.progress span {
  display: block;
  height: 100%;
  background: #60a5fa;
  border-radius: 4px;
}
.workflow summary b {
  color: #a1a1a6;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 12px;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
.chevron { color: #85858b; }
.workflow-body {
  border-top: 1px solid rgba(237, 237, 237, 0.08);
  padding: 16px 20px 20px;
}
.workflow-body > p {
  color: #a1a1a6;
  font-size: 14px;
  margin: 0 0 16px;
}
.file-columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 24px;
}
.file-columns h3 {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 12px;
  font-weight: 500;
  color: #85858b;
  margin: 0 0 8px;
}
.file-columns ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 8px;
}
.file-columns li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  color: #ededed;
  font-size: 12px;
}
.check { color: #4cc38a; }
.dash { color: #85858b; font-size: 16px; line-height: 14px; }
.muted { color: #85858b !important; }
.columns {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-top: 48px;
}
.panel h2 { margin-bottom: 16px; }
.milestones {
  list-style: none;
  padding: 0;
  margin: 0;
  display: grid;
  gap: 12px;
}
.milestones li {
  display: flex;
  gap: 12px;
  color: #a1a1a6;
  font-size: 14px;
  line-height: 1.45;
}
.milestones li span { color: #4cc38a; }
.milestones.next li span { color: #60a5fa; }
footer {
  display: flex;
  justify-content: space-between;
  border-top: 1px solid rgba(237, 237, 237, 0.08);
  margin-top: 40px;
  padding-top: 20px;
  color: #85858b;
  font-size: 12px;
  font-family: 'JetBrains Mono', ui-monospace, monospace;
}
footer a {
  color: #60a5fa;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.live-section, .activity-panel { margin-top: 48px; }
.live-head { margin: 0 0 16px; }
.refresh-note { color: #85858b; font-size: 12px; font-family: 'JetBrains Mono', ui-monospace, monospace; }
.empty-live, .host-card {
  background: #19191b;
  border: 1px solid rgba(237, 237, 237, 0.08);
  border-radius: 12px;
  padding: 20px;
  color: #a1a1a6;
}
.host-card { margin-bottom: 12px; }
.host-heading {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}
.host-heading strong { display: block; color: #ededed; font-weight: 500; font-size: 14px; }
.host-heading small { display: block; color: #85858b; font-size: 12px; font-family: 'JetBrains Mono', ui-monospace, monospace; margin-top: 4px; }
.host-pill {
  font-family: 'JetBrains Mono', ui-monospace, monospace;
  font-size: 12px;
  padding: 4px 8px;
  border-radius: 6px;
  border: 1px solid rgba(237, 237, 237, 0.08);
}
.host-pill.fresh { color: #4cc38a; background: #232325; }
.host-pill.stale { color: #d9a441; background: #232325; }
.service-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
.service-card {
  display: flex;
  gap: 8px;
  align-items: flex-start;
  background: #232325;
  border: 1px solid rgba(237, 237, 237, 0.06);
  border-radius: 8px;
  padding: 12px;
}
.service-card strong { display: block; color: #ededed; font-size: 12px; font-weight: 500; }
.service-card small { display: block; color: #85858b; font-size: 12px; font-family: 'JetBrains Mono', ui-monospace, monospace; margin-top: 4px; font-variant-numeric: tabular-nums; }
.service-light { width: 6px; height: 6px; border-radius: 50%; margin-top: 5px; flex: none; }
.service-light.up { background: #4cc38a; }
.service-light.idle { background: #d9a441; }
.service-light.bad { background: #e5484d; }
.terminal {
  background: #0f0f10;
  border: 1px solid rgba(237, 237, 237, 0.08);
  border-radius: 12px;
  padding: 16px;
  min-height: 128px;
  font: 12px/1.6 'JetBrains Mono', ui-monospace, monospace;
  overflow: auto;
  font-variant-numeric: tabular-nums;
}
.terminal-line {
  display: grid;
  grid-template-columns: 72px 72px 96px 1fr;
  gap: 12px;
}
.terminal-time, .terminal-host { color: #85858b; }
.terminal-level { font-weight: 500; }
.terminal-level.info { color: #60a5fa; }
.terminal-level.success { color: #4cc38a; }
.terminal-level.warning { color: #d9a441; }
.terminal-level.error { color: #e5484d; }
.terminal-message { color: #ededed; }
.terminal-empty { color: #85858b; }

@media (max-width: 760px) {
  .migration-page { padding: 32px 16px 64px; }
  .hero-row, .section-head { display: block; }
  .live-pill { display: inline-block; margin-top: 16px; }
  .meta { flex-wrap: wrap; gap: 12px; }
  .summary-grid { grid-template-columns: repeat(2, 1fr); }
  .workflow summary { grid-template-columns: 1fr auto 20px; gap: 12px; }
  .workflow summary .status-text, .workflow summary .progress { grid-column: 2; }
  .workflow summary b { display: none; }
  .file-columns, .columns { grid-template-columns: 1fr; }
  .section-head .legend { margin-top: 12px; }
  .service-grid { grid-template-columns: 1fr; }
  .refresh-note { display: block; margin-top: 8px; }
  .terminal-line { display: block; }
  .terminal-line > * { margin-right: 8px; }
  footer { display: block; }
  footer a { display: block; margin-top: 8px; }
}
</style>
