// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@pinia/nuxt',
    '@nuxt/ui'
  ],

  // Rendered in the browser only: the session (an in-memory access token, renewed through the
  // backend's HTTP-only refresh cookie) exists only in the browser, so there is nothing to render on a server.
  ssr: false,

  devtools: {
    enabled: true
  },

  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      // The browser tab always reads just "Pocketly" (pages do not add their own titles)
      title: 'Pocketly',
      // The Pocketly logo on a navy tile, so it stays visible on light and dark tab bars
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico', sizes: '16x16 32x32 48x48' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
      ],
      meta: [{ name: 'description', content: 'Pocketly: a savings-focused mobile banking demo.' }]
    },
    // Page changes animate instead of snapping. plugins/page-motion.ts picks the direction per
    // navigation (<html data-motion="forward | back | fade">). Opening a full-screen flow switches
    // layouts, so the layout transition slides the same way. The CSS is in assets/css/main.css
    // and respects "reduce motion".
    pageTransition: { name: 'page', mode: 'out-in' },
    layoutTransition: { name: 'layout', mode: 'out-in' }
  },

  css: ['~/assets/css/main.css'],

  // The Pocketly backend. Override per machine with NUXT_PUBLIC_API_BASE in .env (see .env.example).
  runtimeConfig: {
    public: {
      apiBase: 'https://pocketly-backend-production.up.railway.app/api'
    }
  },

  compatibilityDate: '2026-06-30',

  // Nuxt's generated tsconfig only covers tests/nuxt/**, so the unit tests in tests/ are added here:
  // the editor and `nuxt typecheck` then resolve '~/…' imports and type-check the tests too.
  typescript: {
    tsConfig: {
      include: ['../tests/**/*.ts']
    }
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  // Without server rendering the icons must ship inside the app (from the installed @iconify-json/lucide),
  // otherwise the browser fetches them from api.iconify.design and they vanish when offline.
  icon: {
    clientBundle: {
      scan: true,
      sizeLimitKb: 256,
      // The scan misses icons named in .ts files (e.g. useNavItems), so every icon in use is also listed here
      icons: [
        'lucide:arrow-down', 'lucide:arrow-left', 'lucide:arrow-left-right', 'lucide:arrow-up',
        'lucide:arrow-up-to-line', 'lucide:ban', 'lucide:bell', 'lucide:chart-line', 'lucide:check', 'lucide:circle-check',
        'lucide:chevron-down', 'lucide:chevron-left', 'lucide:chevron-right', 'lucide:circle-alert',
        'lucide:clock', 'lucide:container', 'lucide:delete', 'lucide:download', 'lucide:eye', 'lucide:eye-off',
        'lucide:file-text', 'lucide:house', 'lucide:landmark', 'lucide:life-buoy', 'lucide:lock',
        'lucide:list-checks', 'lucide:lock-keyhole', 'lucide:log-out', 'lucide:mail', 'lucide:minus',
        'lucide:octagon-alert', 'lucide:pencil', 'lucide:phone', 'lucide:piggy-bank', 'lucide:plus',
        'lucide:refresh-cw', 'lucide:scan-line', 'lucide:scroll-text', 'lucide:search', 'lucide:shield', 'lucide:shield-alert',
        'lucide:shield-check', 'lucide:snowflake', 'lucide:store', 'lucide:trash-2', 'lucide:trending-up', 'lucide:triangle-alert', 'lucide:upload', 'lucide:user', 'lucide:users',
        'lucide:wallet', 'lucide:x'
      ]
    },
    fallbackToApi: false
  }
})
