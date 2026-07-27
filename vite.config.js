import { defineConfig } from 'vite'
import { appLoaderPlugin } from './vite-plugins/app-loader.mjs'

export default defineConfig({
  base: './',
  plugins: [
    appLoaderPlugin({
      base: './',
      js: 'assets/index.js',
      css: 'assets/index.css',
    }),
  ],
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
          return 'assets/[name][extname]'
        },
      },
    },
  },
})
