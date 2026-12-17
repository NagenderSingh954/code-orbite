import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(),
     tailwindcss(),
     nodePolyfills({
            include: ["stream", "buffer", "util", "process"],
            globals: {
                Buffer: true,
                global: true,
                process: true,
            },
        })],
   define: {
    global: "globalThis",
  },
  server:{
    allowedHosts:true}
})
