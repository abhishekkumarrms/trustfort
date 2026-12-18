/**
 * Tiny signal that fires once the preloader starts lifting away
 * (or immediately if the preloader is skipped this session).
 * Lets page intros wait instead of playing hidden behind the curtain.
 */
let done = false
const listeners = new Set<() => void>()

export function markPreloaderDone() {
  if (done) return
  done = true
  listeners.forEach((listener) => listener())
  listeners.clear()
}

export function onPreloaderDone(callback: () => void): () => void {
  if (done) {
    callback()
    return () => {}
  }
  listeners.add(callback)
  return () => {
    listeners.delete(callback)
  }
}
