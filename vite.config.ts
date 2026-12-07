import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 상대 경로로 빌드해 하위 경로에 배포해도 파일을 찾을 수 있게 한다.
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
});
