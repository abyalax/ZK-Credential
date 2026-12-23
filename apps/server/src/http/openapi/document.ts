import { paths } from './paths.js';
import { schemas } from './schemas.js';

export const API_VERSION = '0.1.0';

/** OpenAPI 3.1 description of the ZK-Credential API server; rendered by Scalar at `/api/docs`. */
export const buildOpenApiDocument = () => ({
  openapi: '3.1.0',
  info: {
    title: 'ZK-Credential API',
    version: API_VERSION,
    description: [
      'Thin HTTP adapter over the same use cases as the CLI, built for the UI in `web/`.',
      '',
      '- Protocol rejections are normal results (HTTP 200), not errors.',
      '- GPA values are whole numbers scaled by 100 (`350` = 3.50).',
      '- No authentication: bind to localhost only. The holder private key lives in the server.',
      '- A feature that is switched off is absent: its routes answer 404 `FEATURE_DISABLED`. `GET /api/features` says which ones run.',
      '- Run events carry public values only.',
    ].join('\n'),
    license: { name: 'MIT' },
  },
  servers: [{ url: '/', description: 'Same origin (Vite proxies `/api` here)' }],
  tags: [
    { name: 'Features', description: 'Feature flags of this server' },
    { name: 'Auth', description: 'Authentication and session management (P13)' },
    { name: 'Issuer', description: 'Issue and list credentials' },
    { name: 'Holder', description: 'Wallet and proofs' },
    { name: 'Verifier', description: 'Challenges and verification' },
    { name: 'Simulator', description: 'Scenarios and realtime runs' },
  ],
  paths,
  components: {
    schemas,
    securitySchemes: {
      cookieAuth: {
        type: 'apiKey',
        in: 'cookie',
        name: 'zk_at',
        description: 'JWT access token stored in HttpOnly cookie (P13, auth feature)',
      },
    },
  },
});
