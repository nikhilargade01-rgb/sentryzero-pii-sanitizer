import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Injects a strict air-gapped Content Security Policy into the production build output.
 * Applied only at build time so Vite HMR WebSocket remains functional in local dev mode.
 */
function sentryZeroCspPlugin(): Plugin {
  const cspMeta =
    `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none';" />`;

  return {
    name: 'sentryzero-strict-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace('</head>', `  ${cspMeta}\n  </head>`);
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), sentryZeroCspPlugin()],
  base: './',
  build: {
    outDir: 'dist',
    sourcemap: false,
  },
});
