import { usePrefersReducedMotion } from '~/composables/useMotion'

/**
 * Dynamically initializes GSAP + ScrollTrigger on the homepage (client-only).
 * Automatically skips all motion when prefers-reduced-motion is enabled and
 * reverts cleanly on unmount.
 */
export function useHomepageMotion(rootRef: Ref<HTMLElement | null>) {
  const reducedMotion = usePrefersReducedMotion()
  let revertCtx: (() => void) | null = null

  onMounted(async () => {
    if (!import.meta.client || reducedMotion.value || !rootRef.value) return
    try {
      const gsapMod = await import('gsap')
      const scrollMod = await import('gsap/ScrollTrigger')
      const gsap = gsapMod.gsap || gsapMod.default
      const ScrollTrigger = scrollMod.ScrollTrigger || scrollMod.default
      gsap.registerPlugin(ScrollTrigger)

      const ctx = gsap.context(() => {
        // Subtle parallax scrub on the hero visual column
        const heroMedia = rootRef.value!.querySelector('[data-gsap="hero-media"]')
        if (heroMedia) {
          gsap.to(heroMedia, {
            y: -28,
            scale: 0.97,
            ease: 'none',
            scrollTrigger: {
              trigger: heroMedia,
              start: 'top 25%',
              end: 'bottom top',
              scrub: 0.6,
            },
          })
        }

        // Scroll-triggered stagger wave for Core Stack tiles
        const stackTiles = rootRef.value!.querySelectorAll('[data-gsap="stack-tile"]')
        if (stackTiles.length) {
          gsap.from(stackTiles, {
            y: 18,
            opacity: 0,
            scale: 0.9,
            duration: 0.55,
            ease: 'back.out(1.6)',
            stagger: 0.04,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '[data-gsap="stack-section"]',
              start: 'top 86%',
              once: true,
            },
          })
        }

        // Scroll-triggered section headers
        rootRef.value!.querySelectorAll('[data-gsap="section-head"]').forEach((el) => {
          gsap.from(el, {
            y: 22,
            opacity: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: el,
              start: 'top 88%',
              once: true,
            },
          })
        })

        // Scroll-triggered card stagger inside Dispatches & Projects sections
        rootRef.value!.querySelectorAll('[data-gsap="stagger-grid"]').forEach((grid) => {
          const cards = grid.querySelectorAll('[data-gsap="stagger-card"]')
          if (!cards.length) return
          gsap.from(cards, {
            y: 28,
            opacity: 0,
            scale: 0.96,
            duration: 0.68,
            ease: 'power3.out',
            stagger: 0.075,
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: grid,
              start: 'top 86%',
              once: true,
            },
          })
        })
      }, rootRef.value)

      revertCtx = () => ctx.revert()
    } catch {
      // Graceful fallback if GSAP chunk fails to load
    }
  })

  onBeforeUnmount(() => {
    revertCtx?.()
  })
}
