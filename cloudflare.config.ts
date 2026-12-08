import { bindings, defineConfig } from 'cf/config';
import * as entrypoint from './worker/index.ts' with { type: 'cf-worker' };

export default defineConfig({
  accountId: '1fe300d24f619e1d85566fe68ca6ee23',
  worker: {
    name: 'token-wrapped',
    compatibilityDate: '2026-12-08',
    entrypoint,
    domains: ['token-wrapped.com', 'www.token-wrapped.com'],
    env: {
      ASSETS: bindings.assets(),
    },
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*', '/u/*'],
    },
    observability: {
      enabled: true,
      traces: {
        enabled: true,
      },
    },
  },
});
