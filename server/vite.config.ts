import { defineConfig } from 'vite'

const gasFunctions = ['doGet', 'serverApi']

// https://vite.dev/config/
export default defineConfig({
  publicDir: false,
  build: {
    // GAS는 클래스 필드 선언(ES2022)을 읽지 못한다. 더 높이면 clasp push에서 문법 에러가 난다
    target: 'es2021',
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
