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
  <main class="migration-page">
    <header class="hero">
      <p class="eyebrow">JOB AUTOMATION APPLIED · RUST MIGRATION</p>
      <div class="hero-row">
        <div>
          <h1>Migration control room</h1>
          <p class="lede">A clear view of what has moved to Rust, what is being verified, and what still runs on TypeScript.</p>
        </div>
        <span class="live-pill"><i /> TypeScript production preserved</span>
      </div>
      <div class="meta"><span>Live observation {{ updatedAt }}</span><span>Branch <b>{{ branch }}</b></span><span>Latest commit <b>{{ latestCommit }}</b></span></div>
    </header>

    <section class="summary-grid" aria-label="Migration summary">
      <article class="summary-card accent"><span>Overall progress</span><strong>{{ overall }}%</strong><small>Weighted workflow estimate</small></article>
      <article class="summary-card"><span>Workflows tracked</span><strong>{{ workflows.length }}</strong><small>One migration lane per workflow</small></article>
      <article class="summary-card"><span>Rust tests</span><strong>10</strong><small>Passing on latest foundation check</small></article>
      <article class="summary-card"><span>Live processes</span><strong>{{ liveRunning }}</strong><small>{{ liveStale ? `${liveStale} host heartbeat${liveStale > 1 ? 's' : ''} stale` : 'Last host observations are fresh' }}</small></article>
    </section>

    <section class="live-section"><div class="section-head live-head"><div><p class="eyebrow">LIVE HOST STATUS</p><h2>What is running now</h2></div><span class="refresh-note">Read-only · refresh the page for a new snapshot</span></div><div v-if="!live?.hosts.length" class="empty-live">No host heartbeat received yet. The dashboard will populate after the operations monitor publishes its next snapshot.</div><div v-for="host in live?.hosts" :key="host.host" class="host-card"><div class="host-heading"><div><strong>{{ host.host }}</strong><small>Observed {{ ageLabel(host.observedAt) }}</small></div><span :class="['host-pill', Date.now() - Date.parse(host.observedAt) > 900000 ? 'stale' : 'fresh']">{{ Date.now() - Date.parse(host.observedAt) > 900000 ? 'stale' : 'fresh' }}</span></div><div class="service-grid"><div v-for="service in host.services" :key="service.key" class="service-card"><span :class="['service-light', ['online', 'running'].includes(service.state) ? 'up' : service.state === 'missing' ? 'bad' : 'idle']" /><div><strong>{{ service.label }}</strong><small>{{ stateLabel(service) }}<template v-if="service.runs !== undefined"> · runs {{ service.runs }}</template><template v-if="service.memoryMb"> · {{ service.memoryMb }} MB</template></small></div></div></div></div></section>

    <section class="activity-panel"><div class="section-head live-head"><div><p class="eyebrow">LIVE ACTIVITY</p><h2>Runner event stream</h2></div><span class="refresh-note">Auto-refreshes every 10 seconds</span></div><div class="terminal" aria-live="polite"><div v-if="!activity.length" class="terminal-empty">Waiting for the first host event...</div><div v-for="event in activity" :key="event.id" class="terminal-line"><span class="terminal-time">{{ activityTime(event.at) }}</span><span :class="['terminal-level', event.level]">{{ event.level }}</span><span class="terminal-host">{{ event.host }}</span><span class="terminal-message">{{ event.message }}</span></div><span class="cursor" aria-hidden="true">▌</span></div></section>

    <section class="notice"><span class="notice-mark">i</span><div><strong>Current operating rule</strong><p>Rust runs verification and synthetic checks. Live production schedules remain on TypeScript until each workflow passes its own side-effect, reconciliation and rollback gates.</p></div></section>

    <section class="section-head"><div><p class="eyebrow">WORKFLOW STATUS</p><h2>What is done and what remains</h2></div><span class="legend"><i class="dot done" /> Rust work <i class="dot pending" /> Pending</span></section>
    <section class="workflow-list">
      <details v-for="workflow in workflows" :key="workflow.name" class="workflow" :open="workflow.name === 'RemoteYeah' || workflow.name === 'Content review'">
        <summary><span class="workflow-name"><span class="status-dot" :class="workflow.done ? 'active' : ''" />{{ workflow.name }}</span><span class="status-text">{{ workflow.status }}</span><span class="progress"><span :style="{ width: `${workflow.done}%` }" /></span><b>{{ workflow.done }}%</b><span class="chevron">⌄</span></summary>
        <div class="workflow-body"><p>{{ workflow.detail }}</p><div class="file-columns"><div><h3>Done</h3><ul><li v-for="file in workflow.files.done" :key="file"><span class="check">✓</span><code>{{ file }}</code></li><li v-if="!workflow.files.done.length" class="muted">No Rust files yet</li></ul></div><div><h3>Pending</h3><ul><li v-for="file in workflow.files.pending" :key="file"><span class="dash">·</span><code>{{ file }}</code></li></ul></div></div></div>
      </details>
    </section>

    <section class="columns"><article class="panel"><p class="eyebrow">COMPLETED</p><h2>Milestones</h2><ul class="milestones"><li v-for="item in completed" :key="item"><span>✓</span>{{ item }}</li></ul></article><article class="panel"><p class="eyebrow">NEXT</p><h2>Upcoming gates</h2><ul class="milestones next"><li v-for="item in pending" :key="item"><span>→</span>{{ item }}</li></ul></article></section>
    <footer><span>Source: <code>plans/full-rust-migration.md</code></span><a href="https://github.com/pranahonk/JobAutomationApplied/tree/migration/rust-offline-pilot" target="_blank" rel="noopener">View migration branch ↗</a></footer>
  </main>
</template>

<style scoped>
:global(body){background:#0b1120;color:#e5edf8;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.migration-page{max-width:1180px;margin:0 auto;padding:56px 24px 80px}.hero{border-bottom:1px solid #24324a;padding-bottom:32px}.eyebrow{color:#79a8ff;font-size:11px;font-weight:800;letter-spacing:.16em;margin:0 0 14px}.hero-row{display:flex;justify-content:space-between;gap:24px;align-items:flex-start}h1{font-size:clamp(34px,5vw,58px);letter-spacing:-.055em;line-height:1;margin:0 0 16px;color:#fff}.lede{color:#9eacc2;font-size:17px;line-height:1.6;max-width:620px;margin:0}.live-pill{border:1px solid #285d49;color:#8ee5bd;background:#102a27;border-radius:999px;padding:10px 14px;font-size:12px;font-weight:700;white-space:nowrap}.live-pill i{display:inline-block;width:7px;height:7px;background:#48d597;border-radius:50%;margin-right:8px}.meta{display:flex;gap:22px;color:#718198;font-size:12px;margin-top:28px}.meta b,code{color:#c6d4e9;font-family:"SFMono-Regular",Consolas,monospace;font-size:.92em}.summary-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin:28px 0}.summary-card,.panel{background:#111b2e;border:1px solid #22314b;border-radius:14px;padding:20px}.summary-card span,.summary-card small{display:block;color:#8493a9;font-size:12px}.summary-card strong{display:block;color:#fff;font-size:34px;letter-spacing:-.05em;margin:10px 0 4px}.summary-card.accent{border-color:#2458a1;background:linear-gradient(135deg,#12284a,#111b2e)}.notice{display:flex;gap:14px;background:#12213a;border:1px solid #274878;border-radius:14px;padding:18px 20px;color:#b4c5dc}.notice-mark{display:grid;place-items:center;width:22px;height:22px;border:1px solid #6496e8;border-radius:50%;color:#8db8ff;font-weight:800}.notice strong{color:#eaf2ff}.notice p{margin:5px 0 0;line-height:1.5;font-size:14px}.section-head{display:flex;justify-content:space-between;align-items:end;margin:52px 0 18px}.section-head h2,.panel h2{margin:0;color:#fff;font-size:25px;letter-spacing:-.03em}.legend{color:#8594aa;font-size:12px;display:flex;align-items:center;gap:7px}.dot{width:8px;height:8px;border-radius:50%;display:inline-block;margin-left:12px}.dot:first-child{margin-left:0}.dot.done{background:#5d9cff}.dot.pending{background:#59677d}.workflow-list{display:grid;gap:9px}.workflow{background:#111b2e;border:1px solid #22314b;border-radius:12px;overflow:hidden}.workflow summary{display:grid;grid-template-columns:1.2fr 1fr minmax(120px,2fr) 45px 20px;gap:18px;align-items:center;padding:17px 20px;cursor:pointer;list-style:none}.workflow summary::-webkit-details-marker{display:none}.workflow-name{display:flex;align-items:center;gap:10px;color:#eef4ff;font-weight:700}.status-dot{width:8px;height:8px;border-radius:50%;background:#4c5a70}.status-dot.active{background:#63a2ff}.status-text{color:#91a0b5;font-size:13px}.progress{height:6px;background:#243149;border-radius:20px;overflow:hidden}.progress span{display:block;height:100%;background:#4f8ff7;border-radius:20px}.workflow summary b{color:#9db0cc;font-size:12px}.chevron{color:#718198}.workflow-body{border-top:1px solid #22314b;padding:20px 20px 24px}.workflow-body>p{color:#9eacc2;margin:0 0 18px}.file-columns{display:grid;grid-template-columns:1fr 1fr;gap:30px}.file-columns h3{font-size:11px;text-transform:uppercase;letter-spacing:.13em;color:#6f9de9;margin:0 0 10px}.file-columns ul{list-style:none;padding:0;margin:0;display:grid;gap:8px}.file-columns li{display:flex;align-items:flex-start;gap:8px;color:#c4d0e1;font-size:12px}.check{color:#5bdd9e;font-weight:800}.dash{color:#73849d;font-size:18px;line-height:12px}.muted{color:#718198!important}.columns{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:52px}.panel h2{margin-bottom:18px}.milestones{list-style:none;padding:0;margin:0;display:grid;gap:13px}.milestones li{display:flex;gap:11px;color:#b5c3d6;font-size:14px;line-height:1.4}.milestones li span{color:#5bdd9e;font-weight:800}.milestones.next li span{color:#76a9ff}footer{display:flex;justify-content:space-between;border-top:1px solid #24324a;margin-top:40px;padding-top:20px;color:#718198;font-size:12px}footer a{color:#80adff;text-decoration:none}@media(max-width:760px){.migration-page{padding:34px 16px 60px}.hero-row,.section-head{display:block}.live-pill{display:inline-block;margin-top:20px}.meta{flex-wrap:wrap}.summary-grid{grid-template-columns:repeat(2,1fr)}.workflow summary{grid-template-columns:1fr auto 20px;gap:10px}.workflow summary .status-text,.workflow summary .progress{grid-column:2}.workflow summary b{display:none}.file-columns,.columns{grid-template-columns:1fr}.section-head .legend{margin-top:14px}footer{display:block}footer a{display:block;margin-top:10px}}
 .live-section,.activity-panel{margin-top:52px}.live-head{margin:0 0 18px}.refresh-note{color:#718198;font-size:12px}.empty-live,.host-card{background:#111b2e;border:1px solid #22314b;border-radius:12px;padding:20px;color:#9eacc2}.host-card{margin-bottom:12px}.host-heading{display:flex;justify-content:space-between;align-items:center;margin-bottom:16px}.host-heading strong{display:block;color:#eef4ff}.host-heading small{display:block;color:#718198;font-size:12px;margin-top:4px}.host-pill{font-size:11px;text-transform:uppercase;letter-spacing:.1em;padding:5px 9px;border-radius:999px}.host-pill.fresh{color:#8ee5bd;background:#102a27}.host-pill.stale{color:#f2bf91;background:#33251c}.service-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.service-card{display:flex;gap:8px;align-items:flex-start;background:#0d1728;border:1px solid #1d2a40;border-radius:8px;padding:11px}.service-card strong{display:block;color:#cbd8ea;font-size:12px}.service-card small{display:block;color:#718198;font-size:11px;margin-top:4px}.service-light{width:7px;height:7px;border-radius:50%;margin-top:4px;flex:none}.service-light.up{background:#5bdd9e}.service-light.idle{background:#d4a85f}.service-light.bad{background:#ef7474}.terminal{background:#07101d;border:1px solid #203451;border-radius:12px;padding:16px;min-height:130px;font:12px/1.7 "SFMono-Regular",Consolas,monospace;overflow:auto}.terminal-line{display:grid;grid-template-columns:70px 70px 90px 1fr;gap:10px}.terminal-time,.terminal-host{color:#6f849f}.terminal-level{font-weight:700}.terminal-level.info{color:#80adff}.terminal-level.success{color:#5bdd9e}.terminal-level.warning{color:#e9be69}.terminal-level.error{color:#ef7474}.terminal-message{color:#c5d3e7}.terminal-empty{color:#718198}.cursor{color:#72a8ff;animation:blink 1s step-end infinite}@keyframes blink{50%{opacity:0}}@media(max-width:760px){.service-grid{grid-template-columns:1fr}.refresh-note{display:block;margin-top:14px}.terminal-line{display:block}.terminal-line>*{margin-right:9px}}
</style>
