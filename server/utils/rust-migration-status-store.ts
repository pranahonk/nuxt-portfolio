import { getStore } from '@netlify/blobs'

export interface MigrationHostStatus {
  host: string
  observedAt: string
  services: { key:string; label:string; state:string; alwaysOn:boolean; runs?:number; exitCode?:number; restarts?:number; memoryMb?:number }[]
}

export const migrationStore = () => getStore({name:'rust-migration-status',consistency:'strong'})
export const writeMigrationStatus = (status:MigrationHostStatus) => migrationStore().setJSON(status.host,status)
