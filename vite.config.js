import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // three.js is most of the download; it sits in its own chunk, loaded after the title screen
  build: { chunkSizeWarningLimit: 900 },
});
