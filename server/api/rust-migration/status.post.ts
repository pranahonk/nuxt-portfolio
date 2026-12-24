import { createError, getHeader, readBody } from 'h3'
import { migrationStore, writeMigrationStatus, type MigrationHostStatus } from '../../utils/rust-migration-status-store'

export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const expected = config.rustDashboardStatusSecret
  if (!expected || getHeader(event, 'authorization') !== `Bearer ${expected}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const body = await readBody<MigrationHostStatus & {worker: {status:string; head:string; checkedAt?:string; rust:string[]; typescript:string[]; events:{at:string;message:string}[]}; status:string; file:string; detail:string; sha:string}>(event)
  const invalid = createError({statusCode:400,statusMessage:'Invalid status payload'})
  if (!body || !['rust-worker','coding','mac-mini','vps'].includes(body.host) || !Number.isFinite(Date.parse(body.observedAt)) || !Array.isArray(body.services)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid status payload' })
  }
  const store = migrationStore()
  if (body.host === 'rust-worker') {
    const w = body.worker
    if (!w || !['waiting','blocked','compiling','generating'].includes(w.status) || !Array.isArray(w.events)) throw invalid
    const paths = (list:string[] = []) => list.filter(p => /^(src|shared\/src|runners)\/[\w./-]+\.(rs|ts)$/.test(p)).slice(0,1000)
    await store.setJSON(body.host,{observedAt:body.observedAt,status:w.status,head:w.head?.slice(0,10),checkedAt:w.checkedAt,
      rust:paths(w.rust),typescript:paths(w.typescript),events:w.events.slice(-40).map(e=>({at:e.at,message:e.message.slice(0,400)}))})
    return {ok:true,worker:true}
  }
  if (body.host === 'coding') {
    const {status,file,detail,sha,observedAt} = body
    if (!['coding','testing','passed','blocked'].includes(status) || !/^(src|tests)\/[\w/-]+\.rs$/.test(file) || !/^[\w .,():/-]{1,140}$/.test(detail) || !/^[0-9a-f]{10}$/.test(sha)) throw invalid
    const old = await store.get('coding',{type:'json'})
    const events = [...(old?.events || []),{at:observedAt,message:`${sha} · ${status} · ${file} · ${detail}`}].slice(-40)
    await store.setJSON('coding',{status,file,observedAt,events})
    return {ok:true,coding:true}
  }
  await writeMigrationStatus({
    host: body.host.slice(0, 40),
    observedAt: body.observedAt,
    services: body.services.slice(0, 100).map(service => ({
      key: String(service.key).slice(0, 100),
      label: String(service.label).slice(0, 100),
      state: String(service.state).slice(0, 40),
      alwaysOn: Boolean(service.alwaysOn),
      ...(service.runs === undefined ? {} : { runs: Number(service.runs) }),
      ...(service.exitCode === undefined ? {} : { exitCode: Number(service.exitCode) }),
      ...(service.restarts === undefined ? {} : { restarts: Number(service.restarts) }),
      ...(service.memoryMb === undefined ? {} : { memoryMb: Number(service.memoryMb) }),
    })),
  })
  return { ok: true }
})
