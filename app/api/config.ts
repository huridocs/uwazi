import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname } from 'path';
// eslint-disable-next-line no-restricted-imports
import { readFileSync } from 'fs';
import { hostname } from 'os';
import { z } from 'zod';
import type { Tenant } from '#api/tenants/tenant.js';
import uniqueID from '#shared/uniqueID.js';

dotenv.config();

const PostgresEnvSchema = z
  .object({
    POSTGRES_HOST: z.string().default('127.0.0.1'),
    POSTGRES_PORT: z.coerce.number().default(5432),
    POSTGRES_DB: z.string().default('uwazi_development'),
    POSTGRES_USER: z.string().default('migrator_user'),
    POSTGRES_PASSWORD: z.string().default('migrator_user'),
    POSTGRES_APP_USER: z.string().default('app_user'),
    POSTGRES_APP_PASSWORD: z.string().default('app_user'),
    POSTGRES_ADMIN_USER: z.string().default('admin'),
    POSTGRES_ADMIN_PASSWORD: z.string().default('admin'),
    POSTGRES_READ_HOST: z.string().optional(),
    POSTGRES_READ_PORT: z.coerce.number().optional(),
  })
  .passthrough();

const pgEnv = PostgresEnvSchema.parse(process.env);

const QueueBackendSchema = z.enum(['mongo', 'postgres']).default('postgres');

/** Which job store this process's queue worker polls. Run one worker per backend. */
const queueBackend = QueueBackendSchema.parse(process.env.QUEUE_BACKEND || undefined);

const SystemJobsBackendSchema = z.enum(['mongo', 'postgres']).default('postgres');

/** Which store `system`-namespace jobs are dispatched to. Independent of QUEUE_BACKEND. */
const systemJobsBackend = SystemJobsBackendSchema.parse(
  process.env.SYSTEM_JOBS_BACKEND || undefined
);

const SessionsBackendSchema = z.enum(['mongo', 'postgres']).default('postgres');

/** Which Express session store this process uses. One backend for every tenant. */
const resolveSessionsBackend = (value: string | undefined) => {
  const parsed = SessionsBackendSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`SESSIONS_BACKEND must be "mongo" or "postgres", got ${JSON.stringify(value)}`);
  }
  return parsed.data;
};

const sessionsBackend = resolveSessionsBackend(process.env.SESSIONS_BACKEND || undefined);

const TenantsBackendSchema = z.enum(['mongo', 'postgres']).default('postgres');

type TenantsBackend = z.infer<typeof TenantsBackendSchema>;

/** Where this process reads the tenant registry from. One backend for the whole deployment. */
const resolveTenantsBackend = (value: string | undefined): TenantsBackend => {
  const parsed = TenantsBackendSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(`TENANTS_BACKEND must be "mongo" or "postgres", got ${JSON.stringify(value)}`);
  }
  return parsed.data;
};

const tenantsBackend = resolveTenantsBackend(process.env.TENANTS_BACKEND || undefined);

const TenantsPollIntervalSchema = z.coerce.number().positive().default(10);

/** Seconds between registry version checks. Only read when `TENANTS_BACKEND=postgres`. */
const resolveTenantsPollInterval = (value: string | undefined): number => {
  const parsed = TenantsPollIntervalSchema.safeParse(value);
  if (!parsed.success) {
    throw new Error(
      `TENANTS_POLL_INTERVAL_SECONDS must be a positive number of seconds, got ${JSON.stringify(value)}`
    );
  }
  return parsed.data;
};

const tenantsPollIntervalSeconds = resolveTenantsPollInterval(
  process.env.TENANTS_POLL_INTERVAL_SECONDS || undefined
);

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const packageJson = JSON.parse(readFileSync(`${__dirname}/../../package.json`, 'utf-8'));
const { version } = packageJson;

const {
  ACTIVITY_LOGS_FOLDER,
  CUSTOM_UPLOADS_FOLDER,
  DBHOST,
  ELASTICSEARCH_URL,
  ENVIRONMENT,
  FEATURE_FLAG_FILE_CACHE_HEADERS,
  FEATURE_FLAG_IMAGE_THUMBNAILS,
  FEATURE_FLAG_PARAGRAPH_EXTRACTION,
  FEATURE_FLAG_AI_ASSISTANT,
  FEATURE_FLAG_TRANSLATION_SERVICE,
  FEATURE_FLAG_POSTGRES_CORE,
  FEATURE_FLAG_FRONTEND_V1,
  FEATURE_FLAG_EXPERIMENTAL_FEATURES,
  AI_ASSISTANT_SERVICE_URL,
  TRANSLATION_SERVICE_URL,
  DEV_FLAG_TESTING,
  FILES_ROOT_PATH,
  JSON_LOGS,
  MONGO_CONNECTION_POOL_SIZE,
  MONGO_URI,
  QUEUE_NAME,
  ROOT_PATH,
  SENTRY_API_DSN,
  UPLOADS_FOLDER,
  USER_SESSION_SECRET,
  NEW_HEADER,
} = process.env;

const imageThumbnails = FEATURE_FLAG_IMAGE_THUMBNAILS === 'true';

const rootPath = ROOT_PATH || `${__dirname}/../../`;
const filesRootPath = FILES_ROOT_PATH || rootPath;

// this needs to be true in order for uwazi to work properly
// when using multiple node processes
const CLUSTER_MODE = process.env.CLUSTER_MODE || false;

const onlyDBHOST = () => (DBHOST ? `mongodb://${DBHOST}/` : 'mongodb://127.0.0.1/');

const defaultTenantS3Storage = false;
const defaultTenantName = 'default';

const getDefaultTenantPaths = () => {
  if (defaultTenantS3Storage) {
    return {
      uploadedDocuments: `${defaultTenantName}/uploaded_documents/`,
      attachments: `${defaultTenantName}/uploaded_documents/`,
      customUploads: `${defaultTenantName}/custom_uploads/`,
      activityLogs: `${defaultTenantName}/log/`,
    };
  }
  return {
    uploadedDocuments: UPLOADS_FOLDER || `${filesRootPath}/uploaded_documents/`,
    attachments: UPLOADS_FOLDER || `${filesRootPath}/uploaded_documents/`,
    customUploads: CUSTOM_UPLOADS_FOLDER || `${filesRootPath}/custom_uploads/`,
    activityLogs: ACTIVITY_LOGS_FOLDER || `${filesRootPath}/log/`,
  };
};

const defaultTenantPaths = getDefaultTenantPaths();

export const config = {
  VERSION: ENVIRONMENT ? version : `development-${version}`,

  JSON_LOGS: JSON_LOGS || false,

  ENVIRONMENT: ENVIRONMENT || 'development',

  PORT: process.env.PORT || 3000,

  DBHOST: MONGO_URI || onlyDBHOST(),
  DBAUTH: {
    user: process.env.DBUSER,
    pass: process.env.DBPASS,
  },

  mongo_connection_pool_size: Number(MONGO_CONNECTION_POOL_SIZE) || 5,

  rootPath,

  publicAssets: `${rootPath}/public/`,

  userSessionSecret: USER_SESSION_SECRET || uniqueID(),

  elasticsearch: {
    nodes: ELASTICSEARCH_URL ? ELASTICSEARCH_URL.split(',') : ['http://localhost:9200'],
    requestTimeout: 60000,
    auth: {
      apiKey: process.env.ELASTICSEARCH_API_KEY || '',
    },
  },

  mail: {
    defaultSenderEmail: process.env.DEFAULT_SENDER_EMAIL || 'no-reply@uwazi.io',
    defaultSiteName: process.env.DEFAULT_SITE_NAME || 'Uwazi',
    mailerConfig: process.env.MAILER_URL || undefined,
  },

  SHARED_DB: process.env.NODE_ENV === 'test' ? 'uwazi_shared_db_testing' : 'uwazi_shared_db',

  multiTenant: process.env.MULTI_TENANT || false,
  clusterMode: CLUSTER_MODE,
  defaultTenant: <Tenant>{
    name: defaultTenantName,
    dbName:
      process.env.DATABASE_NAME ||
      (process.env.NODE_ENV === 'test' ? 'uwazi_testing' : 'uwazi_development'),
    indexName:
      process.env.INDEX_NAME ||
      (process.env.NODE_ENV === 'test' ? 'uwazi_testing' : 'uwazi_development'),
    uploadedDocuments: defaultTenantPaths.uploadedDocuments,
    attachments: defaultTenantPaths.attachments,
    customUploads: defaultTenantPaths.customUploads,
    activityLogs: defaultTenantPaths.activityLogs,
    domain: process.env.DEFAULT_TENANT_DOMAIN || `${hostname()}:${process.env.PORT || 3000}`,
    featureFlags: {
      s3Storage: defaultTenantS3Storage,
      esReplicas: 0,
      deactivateTestJob: false,
      paragraphExtraction: FEATURE_FLAG_PARAGRAPH_EXTRACTION === 'true' || false,
      fileCacheHeaders: FEATURE_FLAG_FILE_CACHE_HEADERS === 'true' || false,
      testing: DEV_FLAG_TESTING === 'true' || false,
      postgresCore: FEATURE_FLAG_POSTGRES_CORE !== 'false',
      newHeader: NEW_HEADER !== 'false',
      frontendv1: FEATURE_FLAG_FRONTEND_V1 === 'true' || false,
      experimentalFeatures: FEATURE_FLAG_EXPERIMENTAL_FEATURES === 'true' || false,
      aiAssistant: FEATURE_FLAG_AI_ASSISTANT === 'true' || false,
      aiAssistantServiceUrl: AI_ASSISTANT_SERVICE_URL || undefined,
      translationService: FEATURE_FLAG_TRANSLATION_SERVICE === 'true' || false,
      translationServiceUrl: TRANSLATION_SERVICE_URL || undefined,
      telemetry: {
        enabled: false,
        sampleRate: 0.5,
      },
      prometheus: {
        enabled: false,
        sampleRate: 0.5,
      },
    },
  },
  externalServices: (process.env.EXTERNAL_SERVICES || '').toLowerCase() === 'true',
  externalServicesUrls: {
    paragraphExtraction: process.env.PARAGRAPH_EXTRACTION_URL || 'http://localhost:5056',
    aiAssistant: AI_ASSISTANT_SERVICE_URL || 'http://localhost:5051',
  },

  redis: {
    activated: CLUSTER_MODE,
    host: process.env.REDIS_HOST || 'localhost',
    port: parseInt(process.env.REDIS_PORT || '', 10) || 6379,
  },

  sentry: {
    dsn: SENTRY_API_DSN,
    tracesSampleRate: 0.1,
  },
  s3: {
    endpoint: process.env.S3_ENDPOINT || 'http://127.0.0.1:9000',
    bucket: process.env.S3_BUCKET || 'uwazi-development',
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID || 'minioadmin',
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY || 'minioadmin',
    },
    batchSize: parseInt(process.env.S3_BATCH_SIZE || '', 10) || 1000,
  },
  activityLog: {
    maxRows: parseInt(process.env.ACTIVITY_LOG_MAX_ROWS || '', 10) || 20_000,
    chunkRows: parseInt(process.env.ACTIVITY_LOG_CHUNK_ROWS || '', 10) || 10_000,
  },
  githubToken: process.env.GITHUB_TOKEN || '',
  queueName: QUEUE_NAME || 'uwazi_jobs',
  queueBackend,
  systemJobsBackend,
  sessionsBackend,
  tenantsBackend,
  tenantsPollIntervalSeconds,
  imageThumbnails,

  postgres: {
    host: pgEnv.POSTGRES_HOST,
    port: pgEnv.POSTGRES_PORT,
    database: pgEnv.POSTGRES_DB,
    /** Owns the tables: runs migrations and backups, bypasses row level security. */
    migrator: {
      user: pgEnv.POSTGRES_USER,
      password: pgEnv.POSTGRES_PASSWORD,
    },
    /** Runtime traffic, subject to row level security. */
    app: {
      user: pgEnv.POSTGRES_APP_USER,
      password: pgEnv.POSTGRES_APP_PASSWORD,
    },
    /** Superuser: creates and drops scratch databases only. */
    admin: {
      user: pgEnv.POSTGRES_ADMIN_USER,
      password: pgEnv.POSTGRES_ADMIN_PASSWORD,
    },
    /** A read replica, for reporting reads that can be slightly behind. Unset: they read the primary. */
    read: (pgEnv.POSTGRES_READ_HOST
      ? { host: pgEnv.POSTGRES_READ_HOST, port: pgEnv.POSTGRES_READ_PORT ?? pgEnv.POSTGRES_PORT }
      : undefined) as { host: string; port: number } | undefined,
  },
};

export { resolveSessionsBackend, resolveTenantsBackend, resolveTenantsPollInterval };
export type { TenantsBackend };
