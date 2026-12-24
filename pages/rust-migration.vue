<script setup lang="ts">
useHead({title:'Rust migration | Live progress'})
type Stream = {status:string; observedAt:string; events:{at:string;message:string}[]}
type Live = {generatedAt:string; worker?:Stream & {head:string;rust:string[];typescript:string[]}; coding?:Stream & {file:string}; hosts:{host:string;observedAt:string;services:{label:string;exitCode?:number;state:string}[]}[]}
const {data,error,refresh} = await useFetch<Live>('/api/rust-migration/status',{timeout:9000})
let timer:ReturnType<typeof setInterval>
onMounted(()=>{timer=setInterval(()=>refresh({dedupe:'defer'}),10000)})
onUnmounted(()=>clearInterval(timer))
const worker = computed(()=>data.value?.worker)
const coding = computed(()=>data.value?.coding)
const stale = (at:string,seconds:number) => Date.parse(data.value!.generatedAt)-Date.parse(at)>seconds*1000
const time = (at:string) => new Date(at).toLocaleString('en-GB',{timeZone:'Asia/Jakarta'})
const events = computed(()=>[...(worker.value?.events || []),...(coding.value?.events || [])].sort((a,b)=>b.at.localeCompare(a.at)).slice(0,40))
</script>

<template>
  <main class="migration">
    <small>JOB AUTOMATION / migration/rust-offline-pilot</small>
    <h1>Rust migration</h1>
    <p>Offline development · TypeScript still runs production</p>
    <p v-if="error" role="alert">Disconnected. Retrying every 10 seconds.</p>
    <template v-else-if="data">
      <section>
        <h2>Code migration</h2>
        <p v-if="coding">{{ stale(coding.observedAt,1800) ? 'Stale' : coding.status === 'passed' ? 'Last checks passed · waiting for next task' : coding.status }} · {{ coding.file }} · {{ time(coding.observedAt) }}</p>
        <p v-else>Awaiting first coding report</p>
        <h2>VPS policy table verifier</h2>
        <p v-if="worker">{{ stale(worker.observedAt,120) ? 'Stale' : worker.status === 'waiting' ? 'Watching for new commits' : worker.status }} · {{ worker.head }} · last report {{ time(worker.observedAt) }}</p>
        <p v-else>Disconnected</p>
      </section>
      <h2>Migration events · WIB</h2>
      <div class="terminal" role="log">
        <div v-for="e in events" :key="e.at"><time>{{ time(e.at) }}</time> {{ e.message }}</div>
        <span v-if="!events.length">No migration events received.</span>
      </div>
      <p>Auto refresh every 10s · last sync {{ time(data.generatedAt) }} WIB</p>
      <template v-if="worker">
        <h2>Branch inventory</h2>
        <p>Files can overlap during the port. Counts do not measure feature parity.</p>
        <details><summary>Rust files committed ({{ worker.rust.length }})</summary><code v-for="p in worker.rust" :key="p">{{ p }}</code></details>
        <details><summary>TypeScript sources pending retirement ({{ worker.typescript.length }})</summary><code v-for="p in worker.typescript" :key="p">{{ p }}</code></details>
      </template>
      <h2>Production monitors</h2>
      <p v-if="!data.hosts.length">Awaiting host reports</p>
      <details v-for="h in data.hosts" :key="h.host"><summary>{{ h.host }} · {{ stale(h.observedAt,900) ? 'Stale' : time(h.observedAt) }}</summary>
        <code v-for="s in h.services" :key="s.label">{{ s.label }} · {{ s.state }} {{ s.exitCode ? `· last exit ${s.exitCode}` : '' }}</code>
      </details>
    </template>
  </main>
</template>

<style scoped>
.migration{max-width:960px;margin:auto;padding:6rem 1.2rem;overflow-wrap:anywhere}
h1{font-size:clamp(2rem,6vw,4rem);font-weight:700}h2{font-weight:650;font-size:1.2rem;margin-top:1.5rem}
p,summary{padding:.5rem 0}summary{cursor:pointer}code{display:block}
.terminal{background:#101827;color:#dbeafe;font:14px/1.7 monospace;padding:1rem;border-radius:12px;max-height:420px;overflow:auto;margin-top:.6rem}
time{color:#6ee7b7;white-space:nowrap}section,details{border-bottom:1px solid #94a3b866;padding-bottom:.6rem}
</style>
