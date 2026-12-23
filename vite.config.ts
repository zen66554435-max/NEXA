import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(async ({ mode }) => {
  const plugins = [react(), tailwindcss()];
  try {
    // @ts-expect-error -- optional generated source-tags plugin is not present in standard builds
    const m = await import('./.vite-source-tags.js');
    plugins.push(m.sourceTags());
  } catch {
    // The generated source-tags plugin is optional outside the design environment.
  }

  const env = loadEnv(mode, process.cwd(), ['VITE_', 'NEXT_PUBLIC_']);
  const processEnvDefines: Record<string, string> = {};
  for (const [key, value] of Object.entries(env)) {
    processEnvDefines[`process.env.${key}`] = JSON.stringify(value);
  }

  return {
    plugins,
    server: { host: true, allowedHosts: true as const },
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    define: processEnvDefines,
    build: {
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (!id.includes('/node_modules/')) return;
            if (id.includes('/@livekit/components-react/')) return 'livekit-components';
            if (id.includes('/@livekit/components-styles/')) return 'livekit-styles';
            if (id.includes('/livekit-client/')) return 'livekit-client';
            if (id.includes('/@supabase/')) return 'supabase-vendor';
            if (id.includes('/motion/')) return 'motion-vendor';
            if (id.includes('/@radix-ui/') || id.includes('/embla-carousel')) return 'ui-vendor';
            if (id.includes('/lucide-react/')) return 'icons-vendor';
            if (id.includes('/react-router')) return 'router-vendor';
            if (id.includes('/react-dom/') || id.includes('/react/')) return 'react-vendor';
          },
        },
      },
    },
  };
})
