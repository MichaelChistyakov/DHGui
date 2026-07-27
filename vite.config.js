import { defineConfig } from 'vite'
import { devNetworkQrPlugin } from './vite-plugins/dev-network-qr.mjs'

/**
 * index.html loads the app via an inline cache-busting script (no static module tag).
 * Vite still needs a module entry to bundle — inject one for the build, then strip it.
 * In dev, inject @vite/client so the loader can detect Vite and load /src/main.js.
 */
function inlineScriptBundleEntryPlugin() {
  return [
    {
      name: 'inline-script-dev-client',
      apply: 'serve',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (html.includes('/@vite/client')) return html
          return html.replace(
            '</head>',
            '    <script type="module" src="/@vite/client"></script>\n  </head>',
          )
        },
      },
    },
    {
      name: 'inline-script-bundle-entry-pre',
      apply: 'build',
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (html.includes('data-vite-bundle-entry')) return html
          return html.replace(
            '</head>',
            '    <script type="module" src="/src/main.js" data-vite-bundle-entry></script>\n  </head>',
          )
        },
      },
    },
    {
      name: 'inline-script-bundle-entry-post',
      apply: 'build',
      transformIndexHtml: {
        order: 'post',
        handler(html) {
          return html
            .replace(/\s*<script[^>]*data-vite-bundle-entry[^>]*><\/script>/g, '')
            .replace(/\s*<script type="module"[^>]*src="\.\/(?:assets\/)?index\.js"[^>]*><\/script>/g, '')
        },
      },
    },
  ]
}

export default defineConfig({
  base: './',
  plugins: [...inlineScriptBundleEntryPlugin(), devNetworkQrPlugin()],
  server: {
    host: '0.0.0.0',
  },
  preview: {
    host: '0.0.0.0',
  },
  build: {
    rollupOptions: {
      output: {
        entryFileNames: 'assets/[name].js',
        chunkFileNames: 'assets/[name].js',
        assetFileNames: (assetInfo) => {
          const name = assetInfo.names?.[0] || assetInfo.name || ''
          if (name.endsWith('.ttf')) {
            return 'assets/fonts/SFText/[name][extname]'
          }
          if (name.endsWith('.css')) {
            return 'assets/index[extname]'
          }
          return 'assets/[name][extname]'
        },
      },
    },
  },
})
