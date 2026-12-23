// The tests run their own copy of everything: database, files, API, worker, admin panel and website.
import { fileURLToPath } from 'node:url'

export const ROOT = fileURLToPath(new URL('../..', import.meta.url))
export const TMP = `${ROOT}e2e/.tmp`
export const API = 'http://localhost:8200'
export const ADMIN = 'http://localhost:3200'
export const SITE = 'http://localhost:5200'
export const USER = { email: 'owner@example.com', password: 'end to end password' }

export const backendEnv = {
  TF_ENVIRONMENT: 'development',
  TF_DATABASE_URL: process.env.E2E_DATABASE_URL || 'postgresql+psycopg://trustfort:trustfort@127.0.0.1:5434/trustfort_e2e',
  TF_STORAGE: 'local',
  TF_LOCAL_STORAGE_DIR: `${TMP}/storage`,
  TF_SITE_URL: SITE,
  TF_ADMIN_URL: ADMIN,
  TF_API_URL: API,
  TF_SMTP_HOST: '',
  TF_TURNSTILE_SECRET: '',
  TF_ADMIN_PASSWORD: USER.password,
}
