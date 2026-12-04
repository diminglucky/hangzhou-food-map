import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const rootEnvPath = path.resolve(currentDir, '../../../.env')
dotenv.config({ path: rootEnvPath })
dotenv.config()

function numberFromEnv(name: string, fallback: number): number {
  const raw = process.env[name]
  if (!raw) return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: numberFromEnv('API_PORT', 3001),
  webOrigin: process.env.API_ORIGIN ?? 'http://localhost:5173',
  databaseUrl:
    process.env.DATABASE_URL ?? 'postgresql://foodmap:foodmap_dev@localhost:5433/foodmap',
  sessionCookieName: process.env.SESSION_COOKIE_NAME ?? 'foodmap_session',
  sessionTtlDays: numberFromEnv('SESSION_TTL_DAYS', 30),
  amapWebServiceKey: process.env.AMAP_WEB_SERVICE_KEY ?? '',
  amapPoiCacheTtlSeconds: numberFromEnv('AMAP_POI_CACHE_TTL_SECONDS', 300),
  aiModerationBaseUrl: process.env.AI_MODERATION_BASE_URL ?? '',
  aiModerationApiKey: process.env.AI_MODERATION_API_KEY ?? '',
  aiModerationModel: process.env.AI_MODERATION_MODEL ?? '',
  tencentModeration: {
    secretId: process.env.TENCENT_CLOUD_SECRET_ID ?? '',
    secretKey: process.env.TENCENT_CLOUD_SECRET_KEY ?? '',
    region: process.env.TENCENT_CLOUD_TMS_REGION ?? 'ap-guangzhou',
    bizType: process.env.TENCENT_CLOUD_TMS_BIZ_TYPE ?? '',
  },
  tencentImageModeration: {
    secretId: process.env.TENCENT_CLOUD_SECRET_ID ?? '',
    secretKey: process.env.TENCENT_CLOUD_SECRET_KEY ?? '',
    region: process.env.TENCENT_CLOUD_IMS_REGION ?? 'ap-guangzhou',
    bizType: process.env.TENCENT_CLOUD_IMS_BIZ_TYPE ?? '',
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT ?? 'http://localhost:9000',
    region: process.env.S3_REGION ?? 'us-east-1',
    bucket: process.env.S3_BUCKET ?? 'foodmap-media',
    accessKey: process.env.S3_ACCESS_KEY ?? 'foodmap',
    secretKey: process.env.S3_SECRET_KEY ?? 'foodmap_dev_secret',
    publicBaseUrl:
      process.env.S3_PUBLIC_BASE_URL ?? 'http://localhost:9000/foodmap-media',
    forcePathStyle: process.env.S3_FORCE_PATH_STYLE !== 'false',
  },
  seedAdminEmail: process.env.SEED_ADMIN_EMAIL ?? 'admin@hangzhou.local',
  seedAdminPassword: process.env.SEED_ADMIN_PASSWORD ?? 'ChangeMe123!',
} as const

if (env.nodeEnv === 'production') {
  if (!process.env.SESSION_COOKIE_NAME) {
    throw new Error('SESSION_COOKIE_NAME must be configured in production')
  }
}
