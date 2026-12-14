import { defineConfig } from 'vitest/config';

// Integration tests against a RUNNING server. Start it with DEMO_SEED=true on an empty
// database first (see README), then:  npm run test:api
export default defineConfig({
  test: { include: ['tests/api/*.test.ts'], environment: 'node', testTimeout: 30_000, fileParallelism: false },
});
