import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const forPortal = mode === 'crazygames';
  return {
    plugins: [
      react(),
      // the portal's script goes first in <head>, and only in the portal's version
      forPortal && {
        name: 'crazygames-sdk',
        transformIndexHtml: () => [
          { tag: 'script', attrs: { src: 'https://sdk.crazygames.com/crazygames-sdk-v3.js' }, injectTo: 'head-prepend' },
        ],
      },
    ],
    // the portal serves the game from a folder of its own, so paths must be relative there
    base: forPortal ? './' : '/',
    // three.js is most of the download; it sits in its own chunk, loaded after the title screen
    build: { chunkSizeWarningLimit: 900 },
  };
});
