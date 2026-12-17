import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://linzebingo.github.io',
  base: '/blog',
  output: 'static',
  trailingSlash: 'always',
  build: { format: 'directory' },
  markdown: { shikiConfig: { themes: { light: 'github-light', dark: 'github-dark-dimmed' } } },
});
