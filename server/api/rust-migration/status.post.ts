import { createError, getHeader, readBody } from 'h3'
import { writeMigrationStatus, type MigrationHostStatus } from '../../utils/rust-migration-status-store'

export default defineEventHandler(async event => {
  const config = useRuntimeConfig()
  const expected = config.rustDashboardStatusSecret
  if (!expected || getHeader(event, 'authorization') !== `Bearer ${expected}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const body = await readBody<MigrationHostStatus>(event)
  if (!body || !body.host || !body.observedAt || !Array.isArray(body.services)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid status payload' })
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
