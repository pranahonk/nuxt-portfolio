<template>
  <main class="mission-shell">
    <!-- ── Gate ───────────────────────────────────────────────── -->
    <section v-if="authState !== 'authenticated'" class="gate">
      <div class="gate-card">
        <p class="eyebrow">Tiny Courier · Mission room</p>
        <h1>Operator entry</h1>
        <p class="gate-copy">Live view of the development floor: crew, work cards, builds, and schedules. Read-only except the commands you confirm here.</p>
        <form @submit.prevent="login">
          <label for="mission-password">Operator password</label>
          <input
            id="mission-password"
            v-model="password"
            type="password"
            autocomplete="current-password"
            required
            :disabled="authState === 'loading'"
            placeholder="Password"
          >
          <p v-if="loginError" class="form-error" role="alert">{{ loginError }}</p>
          <button class="primary-button" type="submit" :disabled="authState === 'loading'">
            {{ authState === 'loading' ? 'Opening room...' : 'Enter room' }}
          </button>
        </form>
        <p class="gate-note">HttpOnly session · 8 hour expiry</p>
      </div>
    </section>

    <!-- ── Room ───────────────────────────────────────────────── -->
    <template v-else>
      <header class="hud">
        <div class="hud-brand">
          <span class="hud-mark" aria-hidden="true"><i /><i /></span>
          <div>
            <p class="eyebrow">Tiny Courier · Mission room</p>
            <h1>Development floor</h1>
          </div>
        </div>
        <div class="hud-actions">
          <span class="hud-sync" :class="freshnessClass"><span class="pulse-dot" />{{ freshnessLabel }}</span>
          <button class="icon-button" type="button" title="Refresh telemetry" aria-label="Refresh telemetry" @click="loadStatus">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
          </button>
          <button class="ghost-button" type="button" @click="logout">Sign out</button>
        </div>
      </header>

      <div v-if="apiError" class="alert-banner" role="alert"><strong>Telemetry interrupted.</strong> {{ apiError }}</div>

      <section class="stat-strip" aria-label="Mission statistics">
        <article>
          <span class="stat-label">Crew &amp; fleet</span>
          <strong>{{ onlineHosts }}/{{ snapshot?.hosts.length || 0 }}</strong>
          <small>{{ busyRunners ? `${busyRunners} executing a pass` : 'All positions standing by' }}</small>
        </article>
        <article>
          <span class="stat-label">Open tasks</span>
          <strong>{{ openTasks.length }}</strong>
          <small>{{ readyCount }} ready · {{ runningCount }} running · {{ reviewCount }} verifying</small>
        </article>
        <article>
          <span class="stat-label">Workspace</span>
          <strong>{{ snapshot?.ide?.agents.length || 0 }}</strong>
          <small>{{ snapshot?.ide?.relay === 'online' ? 'Relay online' : 'Relay offline' }} · {{ snapshot?.ide?.terminals.length || 0 }} terminals</small>
        </article>
        <article>
          <span class="stat-label">Schedules</span>
          <strong>{{ activeTimers }}/{{ snapshot?.timers?.length || 0 }}</strong>
          <small>{{ snapshot?.coordinator.paused ? 'Coordinator paused' : 'Coordinator armed' }}</small>
        </article>
      </section>

      <section class="stat-strip operator-strip">
        <article class="operator-copy">
          <span class="stat-label">Operator control</span>
          <strong>{{ snapshot?.coordinator.paused ? 'Loop paused' : 'Loop armed' }}</strong>
          <small>{{ snapshot?.coordinator.nextRun ? `Next pass ${formatTime(snapshot.coordinator.nextRun)}` : 'No scheduled pass' }}</small>
        </article>
        <div class="operator-buttons">
          <button v-if="snapshot?.coordinator.paused" class="action-button success-action" type="button" :disabled="commandBusy" @click="confirmCommand('resume')">Resume automation</button>
          <button v-else class="action-button danger-action" type="button" :disabled="commandBusy" @click="confirmCommand('pause')">Pause automation</button>
          <button class="action-button" type="button" :disabled="commandBusy || snapshot?.coordinator.paused" @click="confirmCommand('run_now')">Run a pass now</button>
        </div>
      </section>

      <div class="room-layout">
        <!-- ── Floor ─────────────────────────────────────────── -->
        <div class="room-main">
          <div class="room-toolbar">
            <div class="room-tabs" role="tablist" aria-label="Floor view">
              <button
                v-for="tab in tabs"
                :key="tab"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab"
                :class="{ active: activeTab === tab }"
                @click="activeTab = tab"
              >{{ tab }}</button>
            </div>
            <div class="room-tabs" role="tablist" aria-label="Linked board" :hidden="noLinkedBoard">
              <button type="button" role="tab" :aria-selected="activeOverlay === 'tasks'" :class="{ active: activeOverlay === 'tasks' }" @click="activeOverlay = activeOverlay === 'tasks' ? null : 'tasks'">Tasks</button>
              <button type="button" role="tab" :aria-selected="activeOverlay === 'calendar'" :class="{ active: activeOverlay === 'calendar' }" @click="activeOverlay = activeOverlay === 'calendar' ? null : 'calendar'">Schedules</button>
            </div>
          </div>

          <div v-if="activeOverlay === 'tasks'" class="overlay-panel" role="region" aria-label="Task board">
            <div class="overlay-head">
              <h2>Task board</h2>
              <span class="count-chip">{{ openTasks.length }} open · {{ closedTasks.length }} closed</span>
            </div>
            <div class="board">
              <div v-for="group in taskGroups" :key="group.status" class="board-column">
                <p class="board-column-title">{{ group.label }} <span>{{ group.items.length }}</span></p>
                <div v-for="card in group.items" :key="card.number" class="board-card">
                  <a :href="card.url" target="_blank" rel="noreferrer" class="board-card-main">
                    <span class="board-card-number">#{{ card.number }}</span>
                    <span class="board-card-title">{{ card.title }}</span>
                  </a>
                  <span class="label-row">
                    <span v-for="label in card.labels" :key="label" class="label-chip" :class="`label-${label}`">{{ label }}</span>
                  </span>
                  <div v-if="canPromote(card) || canMoveBack(card)" class="board-card-actions">
                    <button v-if="canPromote(card)" type="button" class="card-action" :disabled="commandBusy" @click="confirmCommand('promote_ready', card.number)">Mark ready</button>
                    <button v-if="canMoveBack(card)" type="button" class="card-action ghost" :disabled="commandBusy" @click="confirmCommand('move_backlog', card.number)">Move to backlog</button>
                  </div>
                </div>
                <p v-if="!group.items.length" class="board-empty">None</p>
              </div>
            </div>
          </div>

          <div v-if="activeOverlay === 'calendar'" class="overlay-panel" role="region" aria-label="Schedules">
            <div class="overlay-head">
              <h2>Scheduled jobs</h2>
              <span class="count-chip">{{ snapshot?.timers?.length || 0 }} timers</span>
            </div>
            <div class="timer-list">
              <div v-for="timer in snapshot?.timers || []" :key="timer.unit" class="timer-row">
                <span class="run-light" :class="timer.state === 'active' ? 'light-good' : 'light-bad'" />
                <span>
                  <strong>{{ timer.unit.replace('.timer', '') }}</strong>
                  <small>next {{ timer.next ? formatTime(timer.next) : '—' }} · last {{ timer.last ? formatTime(timer.last) : '—' }}</small>
                </span>
                <b :class="timer.state === 'active' ? 'text-good' : 'text-bad'">{{ timer.state }}</b>
              </div>
              <p v-if="!snapshot?.timers?.length" class="empty-state">No scheduled jobs reported.</p>
            </div>
          </div>

          <!-- Workspace floor -->
          <div v-show="!activeOverlay || activeOverlay === null" class="pixel-room workspace">
            <div class="room-label"><span>{{ activeTab === 'Workspace' ? 'Workspace' : activeTab }}</span><small>{{ floorSummary }}</small></div>
            <span class="pixel-window window-one" aria-hidden="true" />
            <span class="pixel-window window-two" aria-hidden="true" />
            <span class="pixel-door" aria-hidden="true" />

            <button
              v-for="(station, index) in floorStations"
              :key="station.id"
              type="button"
              class="pixel-station"
              :class="[`station-${(index % 5) + 1}`, `state-${station.state.toLowerCase()}`, { 'offline-station': station.state === 'Offline' }]"
              @click="openStation(station)"
            >
              <PixelCharacter :agent="station.id" />
              <span class="pixel-desk" :class="{ 'no-desk': station.state === 'Idle' }"><i /></span>
              <span class="pixel-station-name">{{ station.name }}</span>
              <span class="badge" :class="station.tone">{{ station.state }}</span>
              <span class="station-task">{{ station.task || station.room }}</span>
            </button>
            <p v-if="!floorStations.length" class="room-empty">No crew reported yet.</p>
          </div>

          <!-- OpenCode crew -->
          <div v-show="!activeOverlay || activeOverlay === null" class="crew-strip">
            <div class="room-label">
              <span>OpenCode crew</span>
              <small v-if="snapshot?.opencode?.runActive">{{ activeWorkers }} working · {{ waitingWorkers }} waiting · {{ stalledWorkers }} stalled · last log {{ logAgeLabel }} ago</small>
              <small v-else>No active run · {{ roleStations.length }} roles defined · last log {{ logAgeLabel }} ago</small>
            </div>
            <div class="crew-grid">
              <button
                v-for="role in roleStations"
                :key="role.id"
                type="button"
                class="crew-card"
                :class="`state-${role.state.toLowerCase()}`"
                @click="openStation(role)"
              >
                <PixelCharacter :agent="role.id" />
                <span class="crew-body">
                  <span class="crew-name">{{ role.name }}</span>
                  <span class="crew-role">{{ role.role }}</span>
                </span>
                <span class="badge" :class="role.tone">{{ role.state }}</span>
              </button>
              <p v-if="!roleStations.length" class="empty-state">No OpenCode run reported.</p>
            </div>
            <p v-if="snapshot?.opencode?.mcpDown?.length" class="crew-alert">
              {{ snapshot.opencode.mcpDown.length }} MCP server(s) unavailable: {{ snapshot.opencode.mcpDown.join(', ') }}
            </p>
          </div>
        </div>

        <!-- ── Side rail ─────────────────────────────────────── -->
        <aside class="room-side">
          <div class="side-card summary-card">
            <h2>Team snapshot</h2>
            <div class="summary-stat"><strong>{{ roleStations.length }}</strong><span>roles defined in the run</span></div>
            <hr>
            <div class="summary-stat"><strong>{{ activeWorkers }}</strong><span>working now</span></div>
            <hr>
            <div class="summary-stat"><strong>{{ waitingWorkers }}</strong><span>waiting on a permission</span></div>
            <hr>
            <div class="summary-stat"><strong :class="{ 'text-bad': stalledWorkers }">{{ stalledWorkers }}</strong><span>stalled (no log {{ logAgeLabel }})</span></div>
            <hr>
            <div class="summary-stat"><strong>{{ onlineHosts }}</strong><span>machines online</span></div>
          </div>

          <div class="side-card feed-card">
            <h2>Recent activity</h2>
            <article v-for="run in topRuns" :key="run.url">
              <a :href="run.url" target="_blank" rel="noreferrer">{{ run.name }}</a>
              <span :class="run.conclusion === 'success' ? 'text-good' : 'text-bad'">{{ run.conclusion || run.status }} · {{ formatTime(run.createdAt) }}</span>
            </article>
            <p v-if="!topRuns.length" class="empty-state">No recent pipeline runs.</p>
          </div>

          <div class="side-card terminals-card">
            <h2>Live terminals</h2>
            <div v-for="term in snapshot?.ide?.terminals || []" :key="term.name" class="terminal-row">
              <span class="run-light light-good" />
              <span><strong>{{ term.name }}</strong><small>{{ term.command }}</small></span>
            </div>
            <p v-if="!snapshot?.ide?.terminals.length" class="empty-state">No live sessions.</p>
            <a v-if="snapshot?.ide?.url" class="ide-open" :href="snapshot.ide.url" target="_blank" rel="noreferrer">
              Open relay
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" /></svg>
            </a>
            <p class="ide-hint">Reachable over Tailscale only.</p>
          </div>

          <div v-if="snapshot?.system" class="side-card system-card">
            <h2>{{ snapshot.system.hostname }}</h2>
            <div class="gauge"><span>Load 1m</span><strong>{{ snapshot.system.load1.toFixed(2) }}</strong><i :style="{ width: bar(loadPct) }" :class="tone(loadPct)" /></div>
            <div class="gauge"><span>Memory</span><strong>{{ memPct }}%</strong><i :style="{ width: bar(memPct) }" :class="tone(memPct)" /></div>
            <div class="gauge"><span>Disk /</span><strong>{{ diskPct }}%</strong><i :style="{ width: bar(diskPct) }" :class="tone(diskPct)" /></div>
            <p class="system-foot">Uptime {{ formatUptime(snapshot.system.uptimeSeconds) }} · {{ snapshot.system.cpus }} vCPU · {{ formatBytes(snapshot.system.memUsed) }} used</p>
          </div>
        </aside>
      </div>

      <footer class="room-foot">
        <span>Schedules: weekdays 09:00–17:00 WIB · bounded hourly passes</span>
        <span>Never auto-merge · one low-risk card per pass · commands require confirmation</span>
      </footer>

      <!-- Station detail -->
      <div v-if="selected" class="modal-backdrop" @click.self="selected = null">
        <section class="detail-modal" role="dialog" aria-modal="true" aria-labelledby="station-title">
          <p class="eyebrow">{{ selected.room }}</p>
          <h2 id="station-title">{{ selected.name }}</h2>
          <dl class="detail-grid">
            <div><dt>State</dt><dd>{{ selected.state }}</dd></div>
            <div><dt>Role</dt><dd>{{ selected.role }}</dd></div>
            <div><dt>Current work</dt><dd>{{ selected.task || 'No active task attributable to this station' }}</dd></div>
            <div v-if="selected.detail"><dt>Last activity</dt><dd>{{ selected.detail }}</dd></div>
            <div><dt>Provenance</dt><dd>{{ selected.kind === 'role' ? 'OpenCode run log' : 'Managed placement' }}</dd></div>
          </dl>
          <div class="modal-actions">
            <button type="button" class="ghost-button" @click="selected = null">Close</button>
          </div>
        </section>
      </div>

      <!-- Confirm command -->
      <div v-if="confirmation" class="modal-backdrop" @click.self="confirmation = null">
        <section class="confirm-modal" role="dialog" aria-modal="true" aria-labelledby="confirm-title">
          <p class="eyebrow">Confirm operator action</p>
          <h2 id="confirm-title">{{ confirmation.title }}</h2>
          <p>{{ confirmation.message }}</p>
          <div class="modal-actions">
            <button type="button" class="ghost-button" @click="confirmation = null">Cancel</button>
            <button type="button" class="primary-button" @click="sendConfirmedCommand">Confirm action</button>
          </div>
        </section>
      </div>
    </template>
  </main>
</template>

<script setup lang="ts">
import { h } from 'vue'
import type { CSSProperties } from 'vue'

type CommandType = 'pause' | 'resume' | 'run_now' | 'promote_ready' | 'move_backlog'
type ServiceState = 'Idle' | 'Working' | 'Reviewing' | 'Collaborating' | 'Waiting' | 'Stalled' | 'Offline' | 'Unknown'
type StationKind = 'machine' | 'role'

interface Card { number: number; title: string; labels: string[]; url: string }
interface Snapshot {
  generatedAt: string
  coordinator: { paused: boolean; service: string; timer: string; nextRun: string | null; activeRun: string | null; lastResult: string }
  runners: Array<{ name: string; status: string; busy: boolean }>
  cards: Card[]
  pullRequests: Array<{ number: number; title: string; state: string; branch: string; url: string; checks: string }>
  recentRuns: Array<{ name: string; conclusion: string; status: string; url: string; createdAt: string }>
  hosts: Array<{ name: string; role: string; status: string }>
  ide?: {
    relay: string
    url: string | null
    agents: Array<{ name: string; status: string; version?: string | null }>
    terminals: Array<{ name: string; command: string; path?: string | null }>
  }
  system?: {
    hostname: string; uptimeSeconds: number; load1: number; load5: number; load15: number; cpus: number
    memTotal: number; memUsed: number; diskTotal: number; diskUsed: number
  }
  timers?: Array<{ unit: string; activates?: string | null; next?: string | null; last?: string | null; state: string }>
  opencode?: {
    runActive: boolean
    activeAgent: string | null
    lastEvent: string | null
    logAgeSeconds: number | null
    mcpDown: string[]
    agents: Array<{ name: string; state: string; mode?: string | null; model?: string | null; lastSeen?: string | null }>
  }
}
interface Command { id: string; type: CommandType; issueNumber?: number; state: string; createdAt: string }
interface Station { id: string; name: string; role: string; state: ServiceState; task: string | null; room: string; tone: string; kind: StationKind; detail: string | null }

definePageMeta({ layout: false })
useSeoMeta({ title: 'Tiny Courier Mission Room', robots: 'noindex, nofollow' })

const authState = ref<'checking' | 'loading' | 'authenticated' | 'guest'>('checking')
const password = ref('')
const loginError = ref('')
const snapshot = ref<Snapshot | null>(null)
const commands = ref<Command[]>([])
const apiError = ref('')
const commandBusy = ref(false)
const confirmation = ref<{ type: CommandType; issueNumber?: number; title: string; message: string } | null>(null)
const selected = ref<Station | null>(null)
const activeTab = ref<'Workspace' | 'Lounge'>('Workspace')
const activeOverlay = ref<'tasks' | 'calendar' | null>(null)
const tabs: Array<'Workspace' | 'Lounge'> = ['Workspace', 'Lounge']
let refreshTimer: ReturnType<typeof setInterval> | null = null

/* ── Pixel crew ─────────────────────────────────────────── */
const HAIR = ['#1d293c', '#b54b45', '#6a4d8d', '#3b2a20', '#c9a24a', '#2f4f3a', '#8b5a2b', '#11151c']
const SKIN = ['#e9b57d', '#c98e5a', '#f1c9a0', '#a8714a', '#dca06e']
const SHIRT = ['#e6b34e', '#70bdcb', '#93ca67', '#e76f51', '#8f7ae6', '#f4a3b4', '#4f9c7a', '#d9534f', '#5a8dee', '#c7a17a']
const PANTS = ['#36475d', '#374052', '#344349', '#4a3b2f', '#2f3a44', '#3d2f4a']

function hashName(name: string) {
  let hash = 2166136261
  for (let i = 0; i < name.length; i += 1) {
    hash ^= name.charCodeAt(i)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

const PixelCharacter = (props: { agent: string }) => {
  const hash = hashName(props.agent)
  const style = {
    '--hair': HAIR[hash % HAIR.length],
    '--skin': SKIN[(hash >>> 4) % SKIN.length],
    '--shirt': SHIRT[(hash >>> 8) % SHIRT.length],
    '--pants': PANTS[(hash >>> 12) % PANTS.length]
  } as CSSProperties
  return h('span', { class: 'pixel-character', style, 'aria-hidden': 'true' }, [
    h('span', { class: 'character-hair' }),
    h('span', { class: 'character-head' }, [h('i'), h('b')]),
    h('span', { class: 'character-torso' }),
    h('span', { class: 'character-arm left' }),
    h('span', { class: 'character-arm right' }),
    h('span', { class: 'character-leg left' }),
    h('span', { class: 'character-leg right' })
  ])
}

/* ── Derived data ───────────────────────────────────────── */
const onlineHosts = computed(() => snapshot.value?.hosts.filter((h) => h.status === 'online').length || 0)
const busyRunners = computed(() => snapshot.value?.runners.filter((r) => r.busy).length || 0)
const openTasks = computed(() => snapshot.value?.cards || [])
const closedTasks = computed(() => snapshot.value?.pullRequests.filter((pr) => pr.state !== 'OPEN') || [])
const readyCount = computed(() => openTasks.value.filter((c) => c.labels.includes('ready')).length)
const runningCount = computed(() => openTasks.value.filter((c) => c.labels.includes('running')).length)
const reviewCount = computed(() => snapshot.value?.cards.filter((c) => c.labels.includes('verification')).length || 0)
const activeTimers = computed(() => snapshot.value?.timers?.filter((t) => t.state === 'active').length || 0)
const topRuns = computed(() => (snapshot.value?.recentRuns || []).slice(0, 5))
const noLinkedBoard = computed(() => !openTasks.value.length && !(snapshot.value?.timers?.length))

// Mirrors the VPS promote_ready guard: only low-risk, non-human backlog cards qualify.
const canPromote = (card: Card) =>
  card.labels.includes('backlog') && card.labels.includes('risk-low') &&
  !card.labels.includes('risk-high') && !card.labels.includes('human-required')
const canMoveBack = (card: Card) => card.labels.includes('ready')

const ageSeconds = computed(() => (snapshot.value ? (Date.now() - new Date(snapshot.value.generatedAt).getTime()) / 1000 : Infinity))
const freshnessClass = computed(() => (ageSeconds.value < 120 ? 'fresh' : ageSeconds.value < 600 ? 'aging' : 'stale'))
const freshnessLabel = computed(() => (ageSeconds.value < 120 ? 'Live telemetry' : ageSeconds.value < 600 ? 'Telemetry delayed' : 'Telemetry stale'))

const memPct = computed(() => (snapshot.value?.system && snapshot.value.system.memTotal > 0 ? Math.round((snapshot.value.system.memUsed / snapshot.value.system.memTotal) * 100) : 0))
const diskPct = computed(() => (snapshot.value?.system && snapshot.value.system.diskTotal > 0 ? Math.round((snapshot.value.system.diskUsed / snapshot.value.system.diskTotal) * 100) : 0))
const loadPct = computed(() => (snapshot.value?.system && snapshot.value.system.cpus > 0 ? Math.round((snapshot.value.system.load1 / snapshot.value.system.cpus) * 100) : 0))

/** Machine hosts on the floor; each carries a real state. */
const floorStations = computed<Station[]>(() => {
  const snap = snapshot.value
  if (!snap) return []
  const stations: Station[] = []
  snap.hosts.forEach((host) => {
    const running = host.status === 'online' && (snap.coordinator.activeRun === 'active' || busyRunners.value > 0)
    const state: ServiceState = host.status !== 'online' ? 'Offline' : host.role === 'Coordinator' && running ? 'Working' : 'Idle'
    stations.push({ id: host.name, name: host.name, role: host.role, state, task: null, room: 'Workspace', tone: toneForState(state), kind: 'machine', detail: null })
  })
  return stations
})

/** OpenCode role agents observed in the live run — the real crew. */
const roleStations = computed<Station[]>(() => {
  const oc = snapshot.value?.opencode
  if (!oc?.agents?.length) return []
  return oc.agents.map((agent) => {
    const state = agent.state as ServiceState
    return {
      id: `role-${agent.name}`,
      name: agent.name,
      role: agent.mode === 'primary' ? 'Primary orchestrator' : 'Role agent',
      state,
      task: agent.model ? agent.model : null,
      room: 'Workspace',
      tone: toneForState(state),
      kind: 'role' as const,
      detail: agent.lastSeen ? `Last seen ${formatTime(agent.lastSeen)}` : 'No activity in this run'
    }
  })
})

const activeWorkers = computed(() => roleStations.value.filter((s) => s.state === 'Working').length)
const idleWorkers = computed(() => roleStations.value.filter((s) => s.state === 'Idle').length)
const waitingWorkers = computed(() => roleStations.value.filter((s) => s.state === 'Waiting').length)
const stalledWorkers = computed(() => roleStations.value.filter((s) => s.state === 'Stalled').length)
const logAgeLabel = computed(() => {
  const age = snapshot.value?.opencode?.logAgeSeconds
  return age === null || age === undefined ? 'no log' : formatUptime(age)
})
const floorSummary = computed(() => `${activeWorkers.value} working · ${idleWorkers.value} idle · ${onlineHosts.value} machines online`)

const taskGroups = computed(() => {
  const cards = openTasks.value
  return [
    { status: 'ready', label: 'Ready', items: cards.filter((c) => c.labels.includes('ready')) },
    { status: 'backlog', label: 'Backlog', items: cards.filter((c) => c.labels.includes('backlog')) },
    { status: 'verification', label: 'Verification', items: cards.filter((c) => c.labels.includes('verification')) },
    { status: 'unlabelled', label: 'Reports & other', items: cards.filter((c) => !c.labels.some((l) => ['ready', 'backlog', 'verification'].includes(l))) }
  ]
})

function toneForState(state: ServiceState) {
  if (state === 'Offline') return 'muted'
  if (state === 'Stalled') return 'bad'
  if (state === 'Waiting') return 'warn'
  if (state === 'Idle' || state === 'Unknown') return 'unknown'
  return 'good'
}
function tone(value: number) {
  return value > 85 ? 'bar-bad' : value > 60 ? 'bar-warn' : 'bar-good'
}
function bar(value: number) {
  return `${Math.min(Math.max(value, 0), 100)}%`
}
function formatBytes(value: number) {
  if (!value) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  const i = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1)
  return `${(value / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`
}
function formatUptime(seconds: number) {
  const d = Math.floor(seconds / 86400)
  const hrs = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${hrs}h`
  if (hrs > 0) return `${hrs}h ${m}m`
  return `${m}m`
}
function formatTime(value: string) {
  return formatJakartaTime(value)
}
function openStation(station: Station) {
  selected.value = station
}

/* ── Backend ────────────────────────────────────────────── */
async function checkSession() {
  try {
    const session = await $fetch<{ authenticated: boolean }>('/api/tiny-courier/auth/session')
    if (!session.authenticated) { authState.value = 'guest'; return }
    authState.value = 'authenticated'
    await loadStatus()
  } catch {
    authState.value = 'guest'
  }
}
async function login() {
  authState.value = 'loading'
  loginError.value = ''
  try {
    await $fetch('/api/tiny-courier/auth/login', { method: 'POST', body: { password: password.value } })
    password.value = ''
    authState.value = 'authenticated'
    await loadStatus()
  } catch (error: any) {
    loginError.value = error?.data?.message || error?.statusMessage || 'Authentication failed'
    authState.value = 'guest'
  }
}
async function logout() {
  await $fetch('/api/tiny-courier/auth/logout', { method: 'POST' })
  if (refreshTimer) clearInterval(refreshTimer)
  authState.value = 'guest'
  snapshot.value = null
}
async function loadStatus() {
  try {
    const data = await $fetch<{ snapshot: Snapshot | null; commands: Command[] }>('/api/tiny-courier/status')
    snapshot.value = data.snapshot
    commands.value = data.commands
    apiError.value = data.snapshot ? '' : 'The VPS has not published its first status snapshot yet.'
  } catch (error: any) {
    if (error?.statusCode === 401) authState.value = 'guest'
    else apiError.value = error?.data?.message || 'Unable to load status.'
  }
}
function confirmCommand(type: CommandType, issueNumber?: number) {
  const copy: Record<CommandType, { title: string; message: string }> = {
    pause: { title: 'Pause development?', message: 'Stops future scheduled passes after the VPS processes this command. Any active pass is allowed to finish.' },
    resume: { title: 'Resume development?', message: 'Removes the stop file and allows future scheduled passes.' },
    run_now: { title: 'Run a development pass now?', message: 'Starts one bounded pass. It will still require an eligible low-risk ready card.' },
    promote_ready: { title: `Mark issue #${issueNumber} ready?`, message: 'Moves the card from backlog to the autonomous development queue.' },
    move_backlog: { title: `Move issue #${issueNumber} back?`, message: 'Removes the card from the autonomous development queue.' }
  }
  confirmation.value = { type, issueNumber, ...copy[type] }
}
async function sendConfirmedCommand() {
  if (!confirmation.value) return
  commandBusy.value = true
  apiError.value = ''
  try {
    await $fetch('/api/tiny-courier/commands', {
      method: 'POST',
      body: { type: confirmation.value.type, issueNumber: confirmation.value.issueNumber }
    })
    confirmation.value = null
    await loadStatus()
  } catch (error: any) {
    apiError.value = error?.data?.message || 'Command could not be queued.'
  } finally {
    commandBusy.value = false
  }
}

onMounted(async () => {
  await checkSession()
  refreshTimer = setInterval(() => {
    if (authState.value === 'authenticated') loadStatus()
  }, 15_000)
})
onBeforeUnmount(() => { if (refreshTimer) clearInterval(refreshTimer) })
</script>

<style scoped>
.mission-shell {
  --bg: #141415; --surface: #19191b; --surface-2: #0f0f10; --line: rgba(237, 237, 237, 0.12); --line-soft: rgba(237, 237, 237, 0.08);
  --text: #ededed; --text-dim: #a1a1a6; --text-faint: #85858b;
  --accent: #60a5fa; --accent-strong: #93c5fd; --good: #4cc38a; --warn: #d9a441; --bad: #e5484d;
  min-height: 100vh; color: var(--text); background: var(--bg);
  font-family: 'IBM Plex Sans', ui-sans-serif, system-ui, -apple-system, sans-serif;
  position: relative;
  font-variant-numeric: tabular-nums;
}
.mission-shell *, .mission-shell *::before, .mission-shell *::after { box-sizing: border-box; }
.eyebrow { margin: 0 0 8px; color: var(--text-faint); font: 400 12px/1.3 'JetBrains Mono', ui-monospace, monospace; letter-spacing: 0; }

/* Gate */
.gate { min-height: 100vh; display: grid; place-items: center; padding: 24px; }
.gate-card { width: min(100%, 420px); padding: 32px; border: 1px solid var(--line-soft); border-radius: 12px; background: var(--surface); position: relative; }
.gate-card h1 { font-size: clamp(28px, 6vw, 36px); line-height: 1.1; font-weight: 500; margin: 0 0 12px; letter-spacing: -0.02em; }
.gate-copy { color: var(--text-dim); line-height: 1.55; margin-bottom: 24px; font-size: 14px; }
.gate-card label { display: block; color: var(--text-dim); font: 400 12px 'JetBrains Mono', ui-monospace, monospace; margin-bottom: 8px; }
.gate-card input { width: 100%; height: 44px; padding: 0 12px; border: 1px solid var(--line); border-radius: 8px; background: #232325; color: var(--text); outline: none; font-size: 14px; }
.gate-card input:focus { border-color: var(--accent); }
.gate-note { display: flex; align-items: center; gap: 8px; margin: 16px 0 0; color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; }

.primary-button { width: 100%; height: 44px; margin-top: 16px; padding: 0 16px; border: 1px solid transparent; border-radius: 8px; background: #ededed; color: #141415; font-size: 14px; font-weight: 500; cursor: pointer; transition: opacity 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.primary-button:hover:not(:disabled) { opacity: 0.9; }
.primary-button:disabled { opacity: 0.55; cursor: wait; }
.form-error { color: var(--bad); font-size: 12px; margin-top: 8px; }
.pulse-dot { width: 6px; height: 6px; flex: none; border-radius: 50%; background: var(--good); }

/* HUD */
.hud { position: relative; z-index: 2; display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 16px clamp(16px, 3vw, 32px); border-bottom: 1px solid var(--line-soft); background: var(--surface); }
.hud-brand { display: flex; align-items: center; gap: 12px; }
.hud-brand h1 { margin: 0; font-size: clamp(18px, 2.4vw, 22px); font-weight: 500; letter-spacing: -0.015em; }
.hud-mark { width: 36px; height: 36px; border: 1px solid var(--line); border-radius: 8px; display: grid; place-items: center; gap: 4px; grid-auto-flow: column; background: #232325; }
.hud-mark i { width: 4px; height: 4px; border-radius: 50%; background: var(--accent); }
.hud-actions { display: flex; align-items: center; gap: 8px; }
.hud-sync { display: inline-flex; align-items: center; gap: 8px; padding: 6px 12px; border: 1px solid var(--line-soft); border-radius: 6px; color: var(--text-dim); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.hud-sync.aging .pulse-dot { background: var(--warn); }
.hud-sync.stale .pulse-dot { background: var(--bad); }
.icon-button, .ghost-button { border: 1px solid var(--line); border-radius: 8px; background: #232325; color: var(--text); cursor: pointer; transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.icon-button { width: 36px; height: 36px; padding: 8px; }
.icon-button svg { fill: none; stroke: currentColor; stroke-width: 1.5; }
.ghost-button { height: 36px; padding: 0 12px; font-size: 13px; font-weight: 500; }
.icon-button:hover, .ghost-button:hover { border-color: var(--accent); color: var(--accent); }
.alert-banner { margin: 16px clamp(16px, 3vw, 32px) 0; padding: 12px 16px; border: 1px solid rgba(229, 72, 77, 0.35); border-left: 2px solid var(--bad); border-radius: 8px; background: var(--surface); color: var(--bad); font-size: 13px; }

/* Stat strips */
.stat-strip { position: relative; z-index: 1; display: grid; grid-template-columns: repeat(4, 1fr); border-bottom: 1px solid var(--line-soft); }
.stat-strip article { min-width: 0; padding: 20px clamp(16px, 3vw, 32px); border-right: 1px solid var(--line-soft); }
.stat-strip article:last-child { border-right: 0; }
.stat-label { display: block; color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; letter-spacing: 0; }
.stat-strip strong { display: block; margin: 8px 0 4px; font: 500 clamp(24px, 3vw, 32px)/1 'JetBrains Mono', ui-monospace, monospace; color: var(--text); }
.stat-strip small { color: var(--text-dim); font-size: 12px; line-height: 1.4; }
.operator-strip { grid-template-columns: minmax(0, 1fr) auto; align-items: center; }
.operator-copy strong { color: var(--text); font-size: 20px; }
.operator-buttons { display: flex; gap: 8px; padding: 16px clamp(16px, 3vw, 32px); }
.action-button { border: 1px solid var(--line); border-radius: 8px; background: #232325; color: var(--text); height: 36px; padding: 0 12px; cursor: pointer; font-weight: 500; font-size: 13px; transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.action-button:hover:not(:disabled) { border-color: var(--accent); }
.action-button:disabled { opacity: 0.45; cursor: not-allowed; }
.danger-action { border-color: rgba(229, 72, 77, 0.45); color: var(--bad); }
.success-action { border-color: rgba(76, 195, 138, 0.45); color: var(--good); }

/* Room layout */
.room-layout { position: relative; z-index: 1; display: grid; grid-template-columns: minmax(0, 1fr) 296px; gap: 16px; padding: 16px clamp(16px, 3vw, 32px) 24px; max-width: 1600px; margin: auto; }
.room-main { min-width: 0; }
.room-toolbar { display: flex; flex-wrap: wrap; gap: 8px; justify-content: space-between; margin-bottom: 12px; }
.room-tabs { display: flex; gap: 4px; }
.room-tabs button { border: 1px solid var(--line-soft); border-radius: 8px; background: var(--surface); color: var(--text-dim); cursor: pointer; font: 12px 'JetBrains Mono', ui-monospace, monospace; letter-spacing: 0; height: 36px; padding: 0 12px; transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1), color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.room-tabs button.active { background: #232325; border-color: var(--accent); color: var(--accent); }

/* Overlay panels */
.overlay-panel { border: 1px solid var(--line-soft); border-radius: 12px; background: var(--surface); margin-bottom: 12px; padding: 16px; }
.overlay-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.overlay-head h2 { margin: 0; font-size: 16px; font-weight: 500; }
.count-chip { color: var(--text-dim); border: 1px solid var(--line-soft); border-radius: 6px; padding: 4px 8px; font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.board { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; }
.board-column { min-width: 0; }
.board-column-title { margin: 0 0 8px; color: var(--text-dim); font: 12px 'JetBrains Mono', ui-monospace, monospace; letter-spacing: 0; }
.board-column-title span { color: var(--text-faint); }
.board-card { display: block; border: 1px solid var(--line-soft); border-radius: 8px; background: #232325; padding: 12px; margin-bottom: 8px; text-decoration: none; color: var(--text); transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.board-card:hover { border-color: var(--line); }
.board-card-main { display: block; text-decoration: none; color: inherit; }
.board-card-number { color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.board-card-title { display: block; font-size: 13px; margin: 4px 0 8px; line-height: 1.4; }
.board-card-actions { display: flex; gap: 4px; margin-top: 8px; }
.card-action { border: 1px solid var(--line); border-radius: 6px; background: var(--surface); color: var(--accent); padding: 4px 8px; cursor: pointer; font: 400 12px 'JetBrains Mono', ui-monospace, monospace; }
.card-action:hover:not(:disabled) { border-color: var(--accent); }
.card-action:disabled { opacity: 0.45; cursor: not-allowed; }
.card-action.ghost { color: var(--text-dim); }
.card-action.ghost:hover:not(:disabled) { color: var(--text); }
.board-empty { color: var(--text-faint); font-size: 12px; }
.label-row { display: flex; flex-wrap: wrap; gap: 4px; }
.label-chip { padding: 2px 6px; border-radius: 4px; background: var(--surface); color: var(--text-dim); font: 11px 'JetBrains Mono', ui-monospace, monospace; }
.label-ready { color: var(--good); }
.label-running { color: var(--warn); }
.label-verification { color: var(--accent); }
.label-backlog { color: var(--text-faint); }

.timer-list { display: grid; gap: 8px; }
.timer-row { display: flex; align-items: center; gap: 12px; padding: 8px 12px; border: 1px solid var(--line-soft); border-radius: 8px; }
.timer-row span:nth-child(2) { min-width: 0; flex: 1; }
.timer-row strong { display: block; font-size: 13px; font-weight: 500; }
.timer-row small { display: block; color: var(--text-faint); margin-top: 2px; font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.timer-row b { font: 400 12px 'JetBrains Mono', ui-monospace, monospace; }
.run-light { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.light-good { background: var(--good); }
.light-bad { background: var(--bad); }

/* Pixel room (kept as visual moment, quiet graphite frame) */
.pixel-room {
  aspect-ratio: 1.55 / 1; min-height: 420px; position: relative; overflow: hidden;
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  background-color: #19191b;
  background-image:
    linear-gradient(90deg, rgba(237, 237, 237, 0.03) 1px, transparent 1px),
    linear-gradient(rgba(237, 237, 237, 0.03) 1px, transparent 1px);
  background-size: 16px 16px;
}
.pixel-room::after { content: ''; position: absolute; inset: auto 0 0 0; height: 36%; background: rgba(237, 237, 237, 0.02); border-top: 1px solid var(--line-soft); pointer-events: none; }
.room-label { position: absolute; left: 12px; right: 12px; top: 12px; z-index: 3; display: flex; justify-content: space-between; padding: 8px 12px; background: #0f0f10; border: 1px solid var(--line-soft); border-radius: 8px; }
.room-label span { color: var(--text); font: 500 12px 'JetBrains Mono', ui-monospace, monospace; }
.room-label small { color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.pixel-window { position: absolute; top: 18%; height: 20%; width: 14%; border: 2px solid var(--line); border-radius: 4px; background: #232325; }
.window-one { left: 9%; } .window-two { right: 9%; }
.pixel-door { position: absolute; bottom: 32%; left: 45%; width: 10%; height: 28%; background: #232325; border: 2px solid var(--line); }
.pixel-door::after { content: ''; position: absolute; right: 12%; top: 54%; width: 4px; height: 4px; border-radius: 50%; background: var(--text-faint); }
.room-empty { position: absolute; left: 32%; bottom: 13%; color: var(--text-dim); font: 12px 'JetBrains Mono', ui-monospace, monospace; z-index: 2; }

/* OpenCode crew strip */
.crew-strip { border: 1px solid var(--line-soft); border-radius: 12px; background: var(--surface); padding: 16px; margin-top: 16px; }
.crew-strip .room-label { position: static; margin-bottom: 12px; }
.crew-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(196px, 1fr)); gap: 8px; }
.crew-card { display: flex; align-items: center; gap: 8px; padding: 8px 12px; border: 1px solid var(--line-soft); border-radius: 8px; background: #232325; color: var(--text); cursor: pointer; text-align: left; transition: border-color 150ms cubic-bezier(0.22, 1, 0.36, 1); }
.crew-card:hover { border-color: var(--line); }
.crew-card .pixel-character { transform: scale(.72); transform-origin: left center; flex: none; }
.crew-body { display: grid; gap: 2px; min-width: 0; flex: 1; }
.crew-name { font: 12px 'JetBrains Mono', ui-monospace, monospace; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.crew-role { color: var(--text-faint); font: 11px 'JetBrains Mono', ui-monospace, monospace; }
.crew-card.state-working { border-color: rgba(76, 195, 138, 0.35); }
.crew-card.state-waiting { border-color: rgba(217, 164, 65, 0.35); }
.crew-card.state-stalled { border-color: rgba(229, 72, 77, 0.45); }
.crew-alert { margin: 12px 0 0; color: var(--warn); font: 12px 'JetBrains Mono', ui-monospace, monospace; line-height: 1.4; }

.pixel-station { position: absolute; z-index: 6; display: grid; gap: 4px; justify-items: center; min-height: 116px; width: 140px; padding: 0; border: 0; background: transparent; color: var(--text); cursor: pointer; text-align: center; }
.pixel-station:hover .pixel-station-name { color: var(--accent); }
.station-1 { left: 18%; bottom: 24%; }
.station-2 { right: 16%; bottom: 20%; }
.station-3 { left: 36%; bottom: 8%; }
.station-4 { right: 34%; bottom: 38%; }
.station-5 { left: 6%; bottom: 12%; }
.pixel-desk { display: block; position: relative; width: 80px; height: 32px; margin: 0 auto; background: #2c2c30; border: 2px solid #0f0f10; }
.pixel-desk i { position: absolute; top: -24px; left: 24px; width: 32px; height: 24px; background: #3b4a63; border: 2px solid #0f0f10; }
.pixel-desk i::after { content: ''; position: absolute; bottom: -6px; left: 12px; width: 6px; height: 6px; background: #0f0f10; }
.pixel-desk.no-desk { opacity: 0.4; }
.pixel-station-name { background: #0f0f10; border: 1px solid var(--line-soft); border-radius: 4px; padding: 2px 6px; font: 12px 'JetBrains Mono', ui-monospace, monospace; line-height: 1.3; }
.station-task { color: var(--text-faint); font: 11px 'JetBrains Mono', ui-monospace, monospace; max-width: 132px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.offline-station { filter: grayscale(1) brightness(.6); }
.badge { padding: 2px 6px; border-radius: 4px; font: 11px 'JetBrains Mono', ui-monospace, monospace; }
.badge.good { background: #232325; color: var(--good); }
.badge.unknown { background: #232325; color: var(--text-dim); }
.badge.muted, .badge.bad { background: #232325; color: var(--bad); }
.badge.warn { background: #232325; color: var(--warn); }

/* Pixel character (static, no continuous loops) */
.pixel-character { --hair: #24394b; --skin: #e9b57d; --shirt: #60a5fa; --pants: #263b55; position: relative; display: inline-block; width: 52px; height: 58px; z-index: 2; }
.character-head, .character-hair, .character-torso, .character-arm, .character-leg { position: absolute; image-rendering: pixelated; }
.character-head { left: 15px; top: 9px; width: 22px; height: 20px; background: var(--skin); box-shadow: inset 4px 0 #d79666; }
.character-head i, .character-head b { position: absolute; top: 9px; display: block; width: 3px; height: 3px; background: #141415; }
.character-head i { left: 5px; } .character-head b { right: 5px; }
.character-hair { left: 12px; top: 5px; width: 5px; height: 5px; background: var(--hair); box-shadow: 4px 4px var(--hair), 8px 0 var(--hair), 12px 0 var(--hair), 16px 0 var(--hair), 20px 4px var(--hair), 24px 8px var(--hair); }
.character-torso { left: 13px; top: 29px; width: 26px; height: 18px; background: var(--shirt); box-shadow: inset 4px 0 rgb(0 0 0 / .16); }
.character-arm { top: 31px; width: 6px; height: 15px; background: var(--skin); }
.character-arm.left { left: 7px; } .character-arm.right { right: 7px; }
.character-leg { bottom: 0; width: 9px; height: 13px; background: var(--pants); }
.character-leg.left { left: 16px; } .character-leg.right { right: 16px; }

/* Side rail */
.room-side { display: grid; gap: 12px; align-content: start; min-width: 0; }
.side-card { border: 1px solid var(--line-soft); border-radius: 12px; background: var(--surface); padding: 16px; }
.side-card h2 { margin: 0 0 12px; font-size: 14px; font-weight: 500; }
.summary-card { display: grid; gap: 8px; }
.summary-stat { display: flex; align-items: baseline; gap: 8px; }
.summary-stat strong { font: 500 20px 'JetBrains Mono', ui-monospace, monospace; color: var(--text); }
.summary-stat span { color: var(--text-dim); font: 12px 'JetBrains Mono', ui-monospace, monospace; line-height: 1.3; }
.summary-card hr { width: 100%; border: 0; border-top: 1px solid var(--line-soft); margin: 4px 0; }
.feed-card article { display: grid; gap: 4px; padding: 8px 0; border-top: 1px solid var(--line-soft); }
.feed-card article:first-of-type { border-top: 0; }
.feed-card a { color: var(--text); text-decoration: none; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.feed-card a:hover { color: var(--accent); }
.feed-card span { color: var(--text-faint); font: 11px 'JetBrains Mono', ui-monospace, monospace; }
.terminals-card .terminal-row { display: flex; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid var(--line-soft); }
.terminals-card .terminal-row:first-of-type { border-top: 0; }
.terminals-card .terminal-row strong { display: block; font-size: 13px; font-weight: 500; }
.terminals-card .terminal-row small { color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.ide-open { display: inline-flex; align-items: center; gap: 6px; margin-top: 12px; padding: 8px 12px; border: 1px solid var(--line); border-radius: 8px; color: var(--text); background: #232325; text-decoration: none; font-size: 13px; font-weight: 500; }
.ide-open:hover { border-color: var(--accent); color: var(--accent); }
.ide-open svg { width: 14px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.5; }
.ide-hint { margin: 8px 0 0; color: var(--text-faint); font: 11px 'JetBrains Mono', ui-monospace, monospace; }
.system-card .gauge { display: grid; grid-template-columns: 1fr auto; align-items: center; gap: 4px 8px; margin-bottom: 12px; }
.system-card .gauge span { color: var(--text-dim); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.system-card .gauge strong { font: 500 13px 'JetBrains Mono', ui-monospace, monospace; }
.system-card .gauge i { grid-column: 1 / -1; display: block; height: 4px; border-radius: 4px; background: #232325; }
.system-card .gauge i.bar-good { background: var(--good); }
.system-card .gauge i.bar-warn { background: var(--warn); }
.system-card .gauge i.bar-bad { background: var(--bad); }
.system-foot { margin: 8px 0 0; color: var(--text-faint); font: 11px 'JetBrains Mono', ui-monospace, monospace; line-height: 1.4; }

.room-foot { display: flex; justify-content: space-between; gap: 16px; padding: 0 clamp(16px, 3vw, 32px) 32px; color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; }
.empty-state { color: var(--text-faint); font-size: 13px; padding: 8px 0; }
.text-good { color: var(--good); } .text-bad { color: var(--bad); }

/* Modals */
.modal-backdrop { position: fixed; z-index: 20; inset: 0; display: grid; place-items: center; padding: 16px; background: rgba(0, 0, 0, 0.72); }
.detail-modal, .confirm-modal { width: min(100%, 460px); border: 1px solid var(--line); border-radius: 12px; background: var(--surface); padding: 24px; }
.detail-modal h2, .confirm-modal h2 { margin: 4px 0 12px; font-size: 18px; font-weight: 500; }
.detail-modal p, .confirm-modal p { color: var(--text-dim); line-height: 1.5; font-size: 14px; }
.detail-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 0; }
.detail-grid dt { color: var(--text-faint); font: 12px 'JetBrains Mono', ui-monospace, monospace; margin-bottom: 4px; }
.detail-grid dd { margin: 0; font-size: 14px; line-height: 1.4; }
.modal-actions { display: flex; justify-content: flex-end; gap: 8px; margin-top: 20px; }
.modal-actions .primary-button { width: auto; margin: 0; }

button:focus-visible, a:focus-visible, input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
@media (max-width: 1100px) { .room-layout { grid-template-columns: 1fr; } .room-side { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
@media (max-width: 900px) {
  .stat-strip { grid-template-columns: repeat(2, 1fr); }
  .board { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .operator-strip { grid-template-columns: 1fr; }
  .hud { flex-wrap: wrap; }
}
@media (max-width: 700px) {
  .room-side { grid-template-columns: 1fr; }
  .pixel-room { aspect-ratio: .95 / 1; min-height: 468px; }
  .station-1 { left: 16%; } .station-2 { right: 4%; } .station-3 { left: 2%; }
  .board { grid-template-columns: 1fr; }
  .room-foot { flex-direction: column; }
  .detail-grid { grid-template-columns: 1fr; }
}
</style>
