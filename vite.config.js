import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { visualizer } from 'rollup-plugin-visualizer';
export default defineConfig(function (_a) {
    var mode = _a.mode;
    var isAnalyze = mode === 'analyze';
    return {
        plugins: [
            react(),
            isAnalyze && visualizer({
                open: false,
                filename: 'dist/stats.html',
                gzipSize: true,
                brotliSize: true,
            }),
        ].filter(Boolean),
        resolve: {
            alias: {
                '@': path.resolve(__dirname, './src'),
            },
        },
        build: {
            target: 'es2022',
            rollupOptions: {
                output: {
                    manualChunks: function (id) {
                        if (id.includes('node_modules')) {
                            if (id.includes('@codemirror')) {
                                return 'vendor-codemirror';
                            }
                            if (id.includes('motion')) {
                                return 'vendor-motion';
                            }
                            return 'vendor';
                        }
                    },
                },
            },
            chunkSizeWarningLimit: 600,
        },
        server: {
            port: 5173,
            host: true,
            watch: {
                ignored: ['**/docs/**', '**/dist/**', '**/.git/**', '**/brain/**', '**/supabase/**'],
            },
        },
        preview: {
            port: 4173,
            host: true,
        },
    };
});
