import { useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useReveal } from '@/animations/useReveal'
import { articleListKey } from '@/cms/keys'
import { ensure, useContent, useContentState } from '@/cms/store'
import { Photo } from '@/cms/ui'
import { PageIntro } from '@/components/figma/PageIntro'
import { longDate } from './date'
import Style from './ArticlesPage.module.css'

/** Every published article, newest first. */
export function ArticlesPage() {
  const ref = useRef<HTMLElement>(null)
  const { intro } = useContent('pages/articles').sections
  const [current] = useSearchParams()
  const here = useLocation().pathname === '/articles'
  // while this page is leaving, the address already belongs to the next one: keep the list as it was
  const [params, keep] = useState(current)
  if (here && params.toString() !== current.toString()) keep(current)
  const key = articleListKey(params)
  const state = useContentState(key)
  const list = state?.status === 'ready' ? state.data : null
  useReveal(ref, [key])

  const category = params.get('category')
  const tag = params.get('tag')
  const link = (changes: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [name, value] of Object.entries(changes)) {
      if (value) next.set(name, value)
      else next.delete(name)
    }
    const query = next.toString()
    return query ? `/articles?${query}` : '/articles'
  }

  return (
    <main ref={ref} className="page">
      {intro && <PageIntro title={intro.heading} text={intro.text} />}

      <div className={Style.wrap}>
        {list && (list.categories.length > 1 || tag) && (
          <nav className={Style.filters} aria-label="Categories">
            <Link to={link({ category: null, tag: null, page: null })} aria-current={!category && !tag ? 'page' : undefined}>
              All
            </Link>
            {list.categories.map((c) => (
              <Link key={c.slug} to={link({ category: c.slug, tag: null, page: null })} aria-current={category === c.slug ? 'page' : undefined}>
                {c.name}
              </Link>
            ))}
          </nav>
        )}

        {!list && state?.status === 'failed' && (
          <p className={Style.note}>
            Articles could not be loaded.{' '}
            <button type="button" onClick={() => void ensure(key)}>
              Try again
            </button>
          </p>
        )}
        {list && !list.items.length && <p className={Style.note}>No articles here yet.</p>}

        {list && (
          <ul key={key} className={Style.grid}>
            {list.items.map((article) => (
              <li key={article.id} className={Style.card} data-reveal="rise">
                <div className={Style.cover}>
                  <Photo media={article.cover} sizes="(max-width: 700px) 100vw, (max-width: 1023px) 50vw, 33vw" loading="lazy" decoding="async" />
                </div>
                <p className={Style.meta}>{[article.category?.name, longDate(article.published_at)].filter(Boolean).join(' · ')}</p>
                <h2 className={Style.title}>
                  <Link to={`/articles/${article.slug}`}>{article.title}</Link>
                </h2>
                {article.excerpt && <p className={Style.excerpt}>{article.excerpt}</p>}
              </li>
            ))}
          </ul>
        )}

        {list && list.pages > 1 && (
          <nav className={Style.pager} aria-label="Pages">
            {list.page > 1 ? <Link to={link({ page: String(list.page - 1) })}>← Newer</Link> : <span />}
            <span>
              {list.page} of {list.pages}
            </span>
            {list.page < list.pages ? <Link to={link({ page: String(list.page + 1) })}>Older →</Link> : <span />}
          </nav>
        )}
      </div>
    </main>
  )
}
