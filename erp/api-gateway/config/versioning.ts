export const API_VERSIONS = {
  V1: 'v1',
  V2: 'v2'
} as const;

export const API_VERSION_HEADER = 'X-API-Version';
export const API_VERSION_PARAM = 'api_version';

export const VERSION_ROUTES = {
  [API_VERSIONS.V1]: {
    prefix: '/api/v1',
    supportedUntil: '2025-12-31',
    deprecationDate: '2025-06-01'
  },
  [API_VERSIONS.V2]: {
    prefix: '/api/v2',
    supportedUntil: '2026-12-31',
    deprecationDate: null // Latest version
  }
};