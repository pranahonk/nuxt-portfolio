/**
 * Homepage motion hook kept as a lightweight no-op so sections never
 * stay hidden at opacity: 0 when jumping directly to anchors or the footer.
 * Load entrance is handled via subtle CSS `.ds-reveal` using the single ease curve.
 */
export function useHomepageMotion(_rootRef: Ref<HTMLElement | null>) {
  // Intentionally no ScrollTrigger opacity:0 reveals or parallax scrub.
}
