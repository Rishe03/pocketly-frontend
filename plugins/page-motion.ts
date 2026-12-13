import { motionFor, nextTrail } from '~/utils/pageMotion'

// Picks the direction of every page change: forward slide, back slide or a tab cross-fade
// (see utils/pageMotion.ts). The direction is set on <html data-motion="…"> before the change
// starts, so the page that leaves and the page that comes in always animate the same way
// (assets/css/main.css). Changes between layouts (Log in → Home, Home → a full-screen flow)
// use the layout fade from nuxt.config instead, so the bottom nav never slides.
export default defineNuxtPlugin(() => {
  const router = useRouter()
  let trail: string[] = []

  router.beforeEach((to, from) => {
    if (!from.matched.length) return // the first page of the visit appears without an animation
    document.documentElement.dataset.motion = motionFor(to.path, from.path, trail.at(-2)).replace('page-', '')
  })

  // Only navigations that actually happened count (not ones a redirect replaced)
  router.afterEach((to, from, failure) => {
    if (failure) return
    trail = trail.length ? nextTrail(trail, to.path, motionFor(to.path, from.path, trail.at(-2))) : [to.path]
  })
})
