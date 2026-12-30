export const MOTION_CURVES = {
  spring: 'cubic-bezier(0.34, 1.36, 0.64, 1)',
  springSoft: 'cubic-bezier(0.22, 1.12, 0.36, 1)',
  layout: 'cubic-bezier(0.22, 1, 0.36, 1)',
  morph: 'cubic-bezier(0.2, 0.9, 0.25, 1)',
  exit: 'cubic-bezier(0.4, 0, 1, 1)',
} as const

/**
 * SSR-safe reactive preference for prefers-reduced-motion.
 * Defaults to false during SSR so initial markup matches normal motion,
 * then immediately syncs to the user's OS setting on client mount.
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
  stiffness?: number
  damping?: number
  mass?: number
  precision?: number
  onUpdate: (value: number) => void
  onComplete?: () => void
  reduced?: boolean
}

/**
 * Lightweight zero-dependency damped harmonic oscillator.
 * Returns a cancel function.
 */
export function animateSpring(options: SpringOptions): () => void {
  const {
    from,
    to,
    stiffness = 280,
    damping = 26,
    mass = 1,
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

  let position = from
  let velocity = 0
  let lastTime = performance.now()
  let rafId: number | null = null
  let cancelled = false

  const step = (now: number) => {
    if (cancelled) return
    const dt = Math.min((now - lastTime) / 1000, 0.064)
    lastTime = now

    const displacement = position - to
    const springForce = -stiffness * displacement
    const dampingForce = -damping * velocity
    const acceleration = (springForce + dampingForce) / mass

    velocity += acceleration * dt
    position += velocity * dt

    if (Math.abs(position - to) < precision && Math.abs(velocity) < precision) {
      onUpdate(to)
      onComplete?.()
      return
    }

    onUpdate(position)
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
 * Plays a GPU-composited FLIP layout animation from snapshot rects to live rects.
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
    duration = 460,
    easing = MOTION_CURVES.springSoft,
    staggerMs = 18,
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

    const delay = Math.min(movedIndex * staggerMs, 140)
    movedIndex += 1

    // Cancel any existing FLIP animation on this node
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
