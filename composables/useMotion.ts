const SINGLE_EASE = 'cubic-bezier(0.22, 1, 0.36, 1)'

export const MOTION_CURVES = {
  spring: SINGLE_EASE,
  springSoft: SINGLE_EASE,
  layout: SINGLE_EASE,
  morph: SINGLE_EASE,
  exit: SINGLE_EASE,
} as const

/**
 * SSR-safe reactive preference for prefers-reduced-motion.
 */
export function usePrefersReducedMotion() {
  const reduced = useState<boolean>('pwijaya-reduced-motion', () => false)

  if (import.meta.client) {
    const sync = () => {
      try {
        reduced.value = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      } catch {
        reduced.value = false
      }
    }

    onMounted(() => {
      sync()
      let mq: MediaQueryList | null = null
      try {
        mq = window.matchMedia('(prefers-reduced-motion: reduce)')
        mq.addEventListener('change', sync)
      } catch {
        mq = null
      }
      onBeforeUnmount(() => {
        mq?.removeEventListener('change', sync)
      })
    })
  }

  return readonly(reduced)
}

export interface SpringOptions {
  from: number
  to: number
  duration?: number
  stiffness?: number
  damping?: number
  mass?: number
  precision?: number
  onUpdate: (value: number) => void
  onComplete?: () => void
  reduced?: boolean
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

/**
 * Calmed tween helper using a single ease-out curve (no overshoot bounce).
 * Signature kept compatible with existing callers.
 */
export function animateSpring(options: SpringOptions): () => void {
  const {
    from,
    to,
    duration = 280,
    precision = 0.002,
    onUpdate,
    onComplete,
    reduced = false,
  } = options

  if (!import.meta.client || reduced || Math.abs(to - from) < precision) {
    onUpdate(to)
    onComplete?.()
    return () => {}
  }

  let rafId: number | null = null
  let cancelled = false
  const start = performance.now()

  const step = (now: number) => {
    if (cancelled) return
    const elapsed = now - start
    const progress = Math.min(1, elapsed / duration)
    const value = from + (to - from) * easeOutQuint(progress)
    onUpdate(value)
    if (progress >= 1) {
      onUpdate(to)
      onComplete?.()
      return
    }
    rafId = window.requestAnimationFrame(step)
  }

  rafId = window.requestAnimationFrame(step)

  return () => {
    cancelled = true
    if (rafId !== null) window.cancelAnimationFrame(rafId)
  }
}

export interface FlipSnapshot {
  rects: Map<string, DOMRect>
}

export function captureFlipSnapshot(container: HTMLElement | null, selector = '[data-flip-id]'): FlipSnapshot {
  const rects = new Map<string, DOMRect>()
  if (!import.meta.client || !container) return { rects }
  const nodes = container.querySelectorAll<HTMLElement>(selector)
  nodes.forEach((node) => {
    const id = node.dataset.flipId
    if (!id) return
    const rect = node.getBoundingClientRect()
    if (rect.width > 0 && rect.height > 0) {
      rects.set(id, rect)
    }
  })
  return { rects }
}

/**
 * Plays a GPU-composited FLIP layout animation using the single easing curve.
 */
export function playFlipLayout(
  container: HTMLElement | null,
  snapshot: FlipSnapshot,
  options: {
    duration?: number
    easing?: string
    staggerMs?: number
    reduced?: boolean
    selector?: string
  } = {},
) {
  if (!import.meta.client || !container || options.reduced || snapshot.rects.size === 0) return
  const {
    duration = 320,
    easing = SINGLE_EASE,
    staggerMs = 20,
    selector = '[data-flip-id]',
  } = options

  const nodes = container.querySelectorAll<HTMLElement>(selector)
  let movedIndex = 0

  nodes.forEach((node) => {
    const id = node.dataset.flipId
    if (!id) return
    const first = snapshot.rects.get(id)
    if (!first) return
    const last = node.getBoundingClientRect()
    const dx = first.left - last.left
    const dy = first.top - last.top
    const sx = last.width > 0 ? first.width / last.width : 1
    const sy = last.height > 0 ? first.height / last.height : 1

    const moved = Math.abs(dx) > 1 || Math.abs(dy) > 1 || Math.abs(sx - 1) > 0.02 || Math.abs(sy - 1) > 0.02
    if (!moved) return

    const delay = Math.min(movedIndex * staggerMs, 100)
    movedIndex += 1

    node.getAnimations?.().forEach((anim) => {
      if ((anim as Animation & { id?: string }).id === 'flip-layout') anim.cancel()
    })

    const anim = node.animate(
      [
        {
          transformOrigin: 'top left',
          transform: `translate3d(${dx}px, ${dy}px, 0) scale(${sx}, ${sy})`,
        },
        {
          transformOrigin: 'top left',
          transform: 'translate3d(0, 0, 0) scale(1, 1)',
        },
      ],
      {
        duration,
        delay,
        easing,
        fill: 'both',
      },
    )
    ;(anim as Animation & { id?: string }).id = 'flip-layout'
  })
}
