export default defineNuxtConfig({
  compatibilityDate: '2025-10-01',
  devtools: { enabled: false },
  css: ['@fontsource-variable/dm-sans/index.css', '@fontsource-variable/fraunces/index.css', '~/assets/main.css'],
  app: { head: {
    title: 'Harvest · Catan companion',
    meta: [{ name: 'theme-color', content: '#f8f6ee' }],
    link: [{ rel: 'icon', href: '/mark.svg' }],
  } },
})
