import { migrationStore } from '../../utils/rust-migration-status-store'

export default defineEventHandler(async event => {
  setResponseHeader(event,'Cache-Control','no-store')
  const store = migrationStore()
  const [worker,coding,...hosts] = await Promise.all(['rust-worker','coding','mac-mini','vps'].map(key => store.get(key,{type:'json'})))
  return {generatedAt:new Date().toISOString(),worker,coding,hosts:hosts.filter(Boolean)}
})
