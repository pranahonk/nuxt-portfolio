import { readMigrationActivity, readMigrationStatuses } from '../../utils/rust-migration-status-store'

export default defineEventHandler(async () => ({
  generatedAt: new Date().toISOString(),
  hosts: await readMigrationStatuses(),
  activity: await readMigrationActivity(),
}))
