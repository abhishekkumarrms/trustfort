import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router'
import { FeedProject } from '../components/FeedProject'
import { useContent } from '@/cms/store'
import { oneLine } from '@/cms/ui'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import Style from './WorkFeedPage.module.css'

/** How many projects are on the page at first, and how many each top-up adds. */
const FIRST = 2
const MORE = 2

/**
 * A project's page: the Work feed (Figma "Desktop - 44") opened at the project picked on the Work
 * page, then one project after another for as long as the visitor keeps scrolling. More projects
 * are added well before the end comes into view.
 */
export function WorkFeedPage() {
  const { slug } = useParams()
  const start = useContent('projects').items.findIndex((p) => p.slug === slug)
  if (start < 0) return <NotFoundPage />
  // a new project picked: start the feed over from it
  return <Feed key={slug} start={start} />
}

function Feed({ start }: { start: number }) {
  const feed = useContent('projects').items
  const [count, setCount] = useState(FIRST)
  const sentinelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setCount((c) => c + MORE)
      },
      // a good screen and a half ahead, so the next project is always ready
      { rootMargin: '0px 0px 150% 0px' },
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [])

  // a fresh observer pass after each top-up, in case the sentinel is still in range
  useEffect(() => {
    const sentinel = sentinelRef.current
    if (!sentinel) return
    const r = sentinel.getBoundingClientRect()
    if (r.top < window.innerHeight * 2.5) {
      const id = window.setTimeout(() => setCount((c) => c + MORE), 200)
      return () => window.clearTimeout(id)
    }
  }, [count])

  return (
    <main className={`page ${Style.page}`}>
      <h1 className={Style.sr_only}>{oneLine(feed[start].title)}</h1>
      <Link to="/works" className={Style.back}>
        ← All work
      </Link>
      {Array.from({ length: count }, (_, i) => (
        <FeedProject key={i} project={feed[(start + i) % feed.length]} first={i === 0} />
      ))}
      <div ref={sentinelRef} className={Style.sentinel} aria-hidden="true" />
    </main>
  )
}
