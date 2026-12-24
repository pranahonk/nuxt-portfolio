import { readMigrationStatuses } from '../../utils/rust-migration-status-store'

export default defineEventHandler(async () => ({
  generatedAt: new Date().toISOString(),
  hosts: await readMigrationStatuses(),
}))
