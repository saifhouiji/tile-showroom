import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // Two pages: the showroom for customers, and the stock for the shop's administrators.
  build: { target: 'es2022', rolldownOptions: { input: ['index.html', 'stock/index.html'] } },
  server: { proxy: { '/api': 'http://localhost:8787' } },
})
