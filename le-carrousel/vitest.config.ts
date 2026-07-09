import { defineConfig } from 'vitest/config'

// Anchors vitest to this project so it doesn't walk up and pick up a parent
// repo's Vite config while le-carrousel lives inside the portfolio repo.
export default defineConfig({
  root: import.meta.dirname,
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
})
