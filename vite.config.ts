import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  const appBase = (process.env.VITE_BASE || '/').replace(/\/?$/, '/');

  return {
    base: appBase,
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png', 'pwa-maskable-512x512.png'],
        manifest: {
          id: './',
          name: 'Segelly — إدارة الونش والربع نقل',
          short_name: 'Segelly',
          description: 'Segelly — نظام إدارة تشغيل الونش وسيارة الربع نقل والسائقين والوقود والصيانة بدون إنترنت',
          theme_color: '#151B17',
          background_color: '#E8E7DE',
          display: 'standalone',
          orientation: 'portrait-primary',
          dir: 'rtl',
          lang: 'ar',
          categories: ['business', 'productivity', 'utilities'],
          screenshots: [
            {
              src: './screenshots/mobile.png',
              sizes: '390x844',
              type: 'image/png',
              form_factor: 'narrow',
              label: 'لوحة اليوم وتسجيل ساعات الونش',
            },
            {
              src: './screenshots/desktop.png',
              sizes: '1440x1000',
              type: 'image/png',
              form_factor: 'wide',
              label: 'لوحة تشغيل الونش على سطح المكتب',
            },
          ],
          shortcuts: [
            {
              name: 'بدء مؤقت الونش',
              short_name: 'الونش',
              description: 'افتح شاشة تسجيل ساعات الونش',
              url: './?tab=crane',
            },
            {
              name: 'تسجيل سولار',
              short_name: 'السولار',
              description: 'سجّل تفويلة جديدة',
              url: './?tab=fuel',
            },
            {
              name: 'تقرير الشهر',
              short_name: 'التقارير',
              description: 'افتح التقارير والتصدير',
              url: './?tab=reports',
            },
          ],
          start_url: '.',
          scope: '.',
          icons: [
            {
              src: './pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: './pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          navigateFallback: `${appBase}index.html`,
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
