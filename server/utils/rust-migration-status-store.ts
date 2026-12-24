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

const store = () => getStore({ name: 'rust-migration-status', consistency: 'strong' })

export async function readMigrationStatuses(): Promise<MigrationHostStatus[]> {
  const current = await store().get('hosts', { type: 'json' }) as MigrationHostStatus[] | null
  return Array.isArray(current) ? current : []
}

export async function writeMigrationStatus(status: MigrationHostStatus): Promise<void> {
  const statuses = (await readMigrationStatuses()).filter(item => item.host !== status.host)
  await store().setJSON('hosts', [...statuses, status])
}
