import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/health': 'https://crazy-dots-arrive.loca.lt',
      '/vehicles': 'https://crazy-dots-arrive.loca.lt',
      '/sensor': 'https://crazy-dots-arrive.loca.lt',
      '/fuelusage': 'https://crazy-dots-arrive.loca.lt',
      '/history': 'https://crazy-dots-arrive.loca.lt',
      '/summarymatrix': 'https://crazy-dots-arrive.loca.lt',
      '/api': 'https://crazy-dots-arrive.loca.lt', // Fallback for any other API routes
    }
  }
});