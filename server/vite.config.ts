import { defineConfig } from 'vite'

const gasFunctions = ['doGet', 'serverApi']

// https://vite.dev/config/
export default defineConfig({
  publicDir: false,
  build: {
    outDir: '../dist',
    emptyOutDir: false,
    minify: false,
    lib: {
      entry: 'src/main.ts',
      formats: ['iife'],
      name: 'Server',
      fileName: () => 'Code.js',
    },
    rolldownOptions: {
      output: {
        footer: gasFunctions
          .map((fn) => `function ${fn}(...args) { return Server.${fn}(...args); }`)
          .join(`\n`),
      }
    }
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
})
