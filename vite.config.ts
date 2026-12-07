import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/** 폴더 안의 모든 파일을 폴더 기준 경로('/' 구분)로 돌려준다. */
function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? listFiles(join(dir, entry.name), `${prefix}${entry.name}/`) : [`${prefix}${entry.name}`],
  );
}

/**
 * 빌드가 끝나면 서비스 워커(dist/sw.js)를 만든다.
 * sw.template.js에 이번 빌드의 파일 목록과, 파일 내용 전체로 계산한 빌드 식별값을 넣는다.
 * 파일이 하나라도 바뀌면 식별값이 바뀌어 기기가 새 판으로 알아보고, 같으면 다시 받지 않는다.
 */
function serviceWorker(): Plugin {
  let outDir = 'dist';
  return {
    name: 'service-worker',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const template = readFileSync(resolve(import.meta.dirname, 'sw.template.js'), 'utf8');
      const files = listFiles(outDir)
        .filter((file) => file !== 'sw.js')
        .sort();
      const hash = createHash('sha256').update(template);
      for (const file of files) hash.update(file).update(readFileSync(join(outDir, file)));
      const source = template
        .replace("'__BUILD_ID__'", JSON.stringify(hash.digest('hex').slice(0, 16)))
        .replace("['__FILES__']", JSON.stringify(files));
      writeFileSync(join(outDir, 'sw.js'), source);
    },
  };
}

export default defineConfig({
  // 상대 경로로 빌드해 하위 경로에 배포해도 파일을 찾을 수 있게 한다.
  base: './',
  plugins: [react(), serviceWorker()],
  test: { include: ['src/**/*.test.ts'] },
});
