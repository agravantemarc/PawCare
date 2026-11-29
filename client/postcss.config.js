import { fileURLToPath } from 'url'

export default {
  plugins: {
    // Absolute path so Tailwind finds its config even when Vite is started from the project root
    tailwindcss: { config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) },
    autoprefixer: {},
  },
}
