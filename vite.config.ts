import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const isSingle = process.env.SINGLEFILE === '1';

export default defineConfig({
  plugins: isSingle ? [viteSingleFile()] : [],
  assetsInclude: ['**/*.png', '**/*.glsl'],
  build: {
    target: 'es2022',
    assetsInlineLimit: isSingle ? 100_000_000 : 4096,
    outDir: isSingle ? 'dist-preview' : 'dist',
    emptyOutDir: true
  }
});
