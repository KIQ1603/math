export default () => ({
  nodeEnv: process.env.NODE_ENV,
  port: parseInt(process.env.PORT ?? '4000', 10),
  // Number of reverse proxies in front of the API (0 = none).
  trustProxy: parseInt(process.env.TRUST_PROXY ?? '0', 10),
  databaseUrl: process.env.DATABASE_URL,
  redisUrl: process.env.REDIS_URL,
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim()),
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN,
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  },
  mail: {
    resendApiKey: process.env.RESEND_API_KEY,
    fromEmail: process.env.MAIL_FROM_EMAIL ?? 'onboarding@resend.dev',
    fromName: process.env.MAIL_FROM_NAME ?? 'SpeedUp',
  },
  google: {
    clientId: process.env.GOOGLE_CLIENT_ID,
  },
});
