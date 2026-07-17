import { wayfinder } from '@laravel/vite-plugin-wayfinder';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import type { Plugin } from 'vite';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    // When opening admin via LAN IP (e.g. 172.16.x.x:8000), HMR must not point at localhost.
    const devHost = env.VITE_DEV_HOST || 'localhost';

    return {
    server: {
        host: '0.0.0.0',
        port: 5173,
        strictPort: true,
        cors: true,
        hmr: {
            host: devHost,
            port: 5173,
        },
        origin: `http://${devHost}:5173`,
    },
    plugins: [
        laravel({
            input: ['resources/css/app.css', 'resources/js/app.tsx'],
            ssr: 'resources/js/ssr.tsx',
            refresh: true,
        }),
        react({
            babel: {
                plugins: [['babel-plugin-react-compiler', { panicThreshold: 'NONE' }]],
            },
        }),
        tailwindcss(),
        // During `npm run build` the prebuild script pre-generates the types,
        // so restrict the plugin to dev (serve) mode to avoid the parallel
        // client+SSR race condition in Vite 7 that corrupts routes/index.ts.
        {
            ...wayfinder({
                // formVariants flag is NOT used here because --with-form is baked into the
                // custom command below. Setting it would append the flag twice.
                formVariants: false,
                watch: true,
                // Delete stale generated index files before regenerating so that
                // PHP's file_put_contents doesn't hit a Windows file-lock caused
                // by VS Code's TypeScript language server holding them open.
                command:
                    process.platform === 'win32'
                        ? 'cmd /c "del /f /q resources\\js\\routes\\index.ts 2>nul & del /f /q resources\\js\\actions\\index.ts 2>nul & C:\\xampp\\php\\php.exe artisan wayfinder:generate --with-form"'
                        : 'php artisan wayfinder:generate --with-form',
            }),
            apply: 'serve',
        } as Plugin,
    ],
    esbuild: {
        jsx: 'automatic',
    },
    };
});
