import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@components': path.resolve(__dirname, './src/components'),
      '@pages': path.resolve(__dirname, './src/pages'),
      '@features': path.resolve(__dirname, './src/features'),
      '@lib': path.resolve(__dirname, './src/lib'),
      '@hooks': path.resolve(__dirname, './src/hooks'),
      '@types': path.resolve(__dirname, './src/types'),
      '@stores': path.resolve(__dirname, './src/stores'),
      '@utils': path.resolve(__dirname, './src/utils'),
      '@project-spec': path.resolve(__dirname, './packages/project-spec/src'),
      '@question-engine': path.resolve(__dirname, './packages/question-engine/src'),
      '@profiles': path.resolve(__dirname, './packages/profiles/src'),
      '@technology-rules': path.resolve(__dirname, './packages/technology-rules/src'),
      '@readiness': path.resolve(__dirname, './packages/readiness/src'),
      '@compiler': path.resolve(__dirname, './packages/compiler/src'),
      '@evidence': path.resolve(__dirname, './packages/evidence/src'),
      '@requirements': path.resolve(__dirname, './packages/requirements/src'),
      '@portable-bundle': path.resolve(__dirname, './packages/portable-bundle/src'),
      '@reticle-container': path.resolve(__dirname, './packages/reticle-container/src'),
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
  server: {
    port: 5173,
    strictPort: false,
  },
});
