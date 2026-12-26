import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import ask from './api/ask.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), ['OPENAI_API_KEY', 'PORTFOLIO_AI_MODEL'])
  for (const [name, value] of Object.entries(env)) process.env[name] ??= value
  const mount = server => { server.middlewares.use('/api/ask', ask) }
  return { plugins: [react(), tailwindcss(), {
    name: 'portfolio-assistant', configureServer: mount, configurePreviewServer: mount,
  }] }
})
