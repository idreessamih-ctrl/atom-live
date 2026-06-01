export const DATABASE_CONFIG = {
  primary: {
    host: process.env.DB_PRIMARY_HOST!,
    port: parseInt(process.env.DB_PRIMARY_PORT || '5432'),
    database: process.env.DB_NAME!,
    user: process.env.DB_PRIMARY_USER!,
    password: process.env.DB_PRIMARY_PASSWORD!,
    pool: {
      min: 10,
      max: 50,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      idleTimeoutMillis: 60000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200
    },
    statementTimeout: 30000,
    queryTimeout: 30000,
    applicationName: 'nexus-erp-primary'
  },
  replica: {
    host: process.env.DB_REPLICA_HOST!,
    port: parseInt(process.env.DB_REPLICA_PORT || '5432'),
    database: process.env.DB_NAME!,
    user: process.env.DB_REPLICA_USER!,
    password: process.env.DB_REPLICA_PASSWORD!,
    pool: {
      min: 5,
      max: 30,
      acquireTimeoutMillis: 30000,
      createTimeoutMillis: 30000,
      idleTimeoutMillis: 60000,
      reapIntervalMillis: 1000,
      createRetryIntervalMillis: 200
    },
    statementTimeout: 60000, // Longer timeout for reporting queries
    queryTimeout: 60000,
    applicationName: 'nexus-erp-replica'
  }
};