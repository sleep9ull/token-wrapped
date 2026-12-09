import { bindings, defineConfig, exports } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  accountId: '1fe300d24f619e1d85566fe68ca6ee23',
  worker: {
    name: 'token-wrapped',
    compatibilityDate: '2026-12-08',
    entrypoint,
    domains: ['token-wrapped.com', 'www.token-wrapped.com'],
    exports: {
      WallDirectory: exports.durableObject({ storage: 'sqlite' }),
    },
    env: {
      ASSETS: bindings.assets(),
      WALL_DIRECTORY: bindings.durableObject({
        worker: 'token-wrapped',
        exportName: 'WallDirectory',
      }),
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/', '/demo', '/sitemap.xml', '/api/*', '/u/*'],
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
