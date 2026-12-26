import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * LINE やメールのリンク先カードは JavaScript を動かさずに HTML だけを読む。
 * 共有するリンクの種類ごとに、題名と説明だけを変えた HTML を書き出す(振り分けは vercel.json)。
 */
const SHARE: Record<string, { title: string; desc: string; index?: boolean }> = {
  'share-report': { title: '作業写真レポート', desc: '貨物の検品結果と作業写真です。ログインなしでご覧いただけます。' },
  'share-work': { title: '貨物の検品・写真撮影のお願い', desc: 'スマートフォンで開くと、確認する項目と撮影する箇所が表示されます。アプリもログインも不要です。' },
  'share-check': { title: '現場写真のご確認', desc: '現場の写真を見て、MTL Japan へ送るものを選べます。最初に開いた方が暗証番号を決めます。' },
  'share-driver': { title: '配達時の撮影のお願い / Delivery photos', desc: '引き渡した荷物と、サイン済みの受領書を撮るだけです。Take photos of the delivered cargo and the signed receipt. Русский・Қазақша・Кыргызча・中文・한국어・Tiếng Việt' },
  'share-sample': { title: 'ConCheck の見本', desc: '届くレポートと、作業する方の画面をお試しいただけます。', index: true },
};
const sharePages = (): Plugin => ({
  name: 'share-pages', apply: 'build', enforce: 'post',
  generateBundle(_, bundle) {
    const page = bundle['index.html'];
    if (page?.type !== 'asset') return;
    const html = String(page.source);
    for (const [name, p] of Object.entries(SHARE)) {
      this.emitFile({ type: 'asset', fileName: `${name}.html`, source: html
        .replace(/<title>.*?<\/title>/, `<title>${p.title}</title>${p.index ? '' : '<meta name="robots" content="noindex" />'}`)
        .replace(/(<meta property="og:title" content=")[^"]*/, `$1${p.title}`)
        .replace(/(<meta (?:property="og:description"|name="description") content=")[^"]*/g, `$1${p.desc}`) });
    }
  },
});

export default defineConfig({
  plugins: [
    react(), sharePages(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        skipWaiting: true, clientsClaim: true, cleanupOutdatedCaches: true,
        // three.js and xlsx are lazy-loaded only in the admin load calculator —
        // keep them out of the mobile worker/viewer precache.
        globIgnores: ['**/three.module-*.js', '**/xlsx-*.js'],
        // 画面を開くときは、まずサーバーの新しい版を使う。端末に残った前の版は、圏外か 4 秒待っても
        // 返事がないときだけ使う。前の版が先に出ると、新しく増えたリンクが「ページが見つかりません」になる。
        navigateFallback: null,
        directoryIndex: 'use-network', // 「/」も端末の index.html に読み替えさせない(この名前のファイルは無い)
        runtimeCaching: [{
          urlPattern: ({ request }) => request.mode === 'navigate',
          handler: 'NetworkFirst',
          options: {
            cacheName: 'pages', networkTimeoutSeconds: 4,
            plugins: [{
              // リンクごとの画面は端末に残さず、共通の index.html だけを控えに使う。
              // この関数は文字列のまま sw.js に写されるため、async は使わない(変換用の補助関数が無く動かない)。
              cacheWillUpdate: () => Promise.resolve(null),
              cachedResponseWillBeUsed: () => caches.match('/index.html', { ignoreSearch: true }),
            }],
          },
        }],
      },
      manifest: {
        name: 'ConCheck', short_name: 'ConCheck',
        theme_color: '#0F1B26', background_color: '#0F1B26', display: 'standalone',
        icons: [],
      },
    }),
  ],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./test/setup.ts'],
    env: { VITE_SUPABASE_URL: 'http://localhost:54321', VITE_SUPABASE_ANON_KEY: 'test-anon-key' },
  },
});
