export const JWT_CONFIG = {
  accessToken: {
    secret: process.env.JWT_ACCESS_SECRET!,
    expiresIn: '15m',
    algorithm: 'RS256' as const,
    issuer: 'nexus-erp',
    audience: 'nexus-api'
  },
  refreshToken: {
    secret: process.env.JWT_REFRESH_SECRET!,
    expiresIn: '7d',
    algorithm: 'RS256' as const,
    issuer: 'nexus-erp',
    audience: 'nexus-api'
  },
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/api/auth'
  }
};