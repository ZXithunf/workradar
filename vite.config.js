import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Commit the build came from (Vercel sets VERCEL_GIT_COMMIT_SHA, GitHub Actions sets GITHUB_SHA).
// Written into <meta name="build-sha"> so the post-deploy workflow can tell when production is live.
const sha = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA || 'dev';
const buildSha = { name: 'build-sha', transformIndexHtml: (html) => html.replace('%BUILD_SHA%', sha) };

// `npm run build` -> dist/ (normal static site)
// `npm run build:single` -> dist-single/index.html (one self-contained file for sharing)
export default defineConfig(({ mode }) => ({
  plugins: mode === 'single' ? [react(), viteSingleFile(), buildSha] : [react(), buildSha],
  base: './',
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist' },
}));
