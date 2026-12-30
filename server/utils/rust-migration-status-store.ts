import { getStore } from '@netlify/blobs'

export interface MigrationHostStatus {
  host: string
  observedAt: string
  services: Array<{
    key: string
    label: string
    state: string
    alwaysOn: boolean
    runs?: number
    exitCode?: number
    restarts?: number
    memoryMb?: number
  }>
}

export interface MigrationActivity {
  id: string
  at: string
  host: string
  level: 'info' | 'success' | 'warning' | 'error'
  message: string
}

const store = () => getStore({ name: 'rust-migration-status', consistency: 'strong' })
export const migrationStore = store

export async function readMigrationStatuses(): Promise<MigrationHostStatus[]> {
  const current = await store().get('hosts', { type: 'json' }) as MigrationHostStatus[] | null
  return Array.isArray(current) ? current : []
}

export async function readMigrationActivity(): Promise<MigrationActivity[]> {
  const current = await store().get('activity', { type: 'json' }) as MigrationActivity[] | null
  return Array.isArray(current) ? current : []
}

export async function writeMigrationStatus(status: MigrationHostStatus): Promise<void> {
  const statuses = await readMigrationStatuses()
  const previous = statuses.find(item => item.host === status.host)
  const activity = await readMigrationActivity()
  const now = status.observedAt
  const events: MigrationActivity[] = []
  const add = (level: MigrationActivity['level'], message: string) => events.push({ id: `${status.host}-${Date.parse(now)}-${events.length}`, at: now, host: status.host, level, message })

  if (!previous) add('success', `Connected to ${status.host} and received the first runtime snapshot`)
  else {
    for (const service of status.services) {
      const old = previous.services.find(item => item.key === service.key)
      if (!old) add('info', `${service.label} was discovered (${service.state})`)
      else if (old.state !== service.state) {
        const level = ['online', 'running'].includes(service.state) ? 'success' : service.state === 'missing' ? 'error' : service.exitCode && service.exitCode !== 0 ? 'error' : 'warning'
        add(level, `${service.label} changed from ${old.state} to ${service.state}`)
      } else if (service.exitCode !== undefined && service.exitCode !== old.exitCode) {
        add(service.exitCode === 0 ? 'success' : 'error', `${service.label} finished with exit code ${service.exitCode}`)
      }
    }
    if (!events.length) add('info', `Heartbeat received from ${status.host}; no service changes`)
  }

  await store().setJSON('activity', [...activity, ...events].slice(-200))
  await store().setJSON('hosts', [...statuses.filter(item => item.host !== status.host), status])
}
