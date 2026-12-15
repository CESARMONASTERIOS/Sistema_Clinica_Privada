import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
// El proxy fija la IP del cliente para que el registro de acceso también identifique al celular.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        configure(proxy) {
          proxy.on('proxyReq', (salida, entrada) =>
            salida.setHeader('X-Forwarded-For', entrada.socket.remoteAddress || '127.0.0.1'),
          );
        },
      },
    },
  },
});
