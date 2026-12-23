import { useState } from 'react'
import { useLocation } from 'react-router'
import { ensure, useContentState } from '@/cms/store'
import Prose from '@/pages/articles/article/Prose.module.css'
import Article from '@/pages/articles/article/ArticlePage.module.css'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'

/** Privacy policy, terms and conditions (Settings → Policies). Each exists once it has text. */
export function PolicyPage() {
  // fixed on arrival: the address changes before this page has left the screen
  const path = useLocation().pathname
  const [key] = useState(() => (path.startsWith('/terms') ? 'policies/terms' : 'policies/privacy') as 'policies/terms' | 'policies/privacy')
  const state = useContentState(key)

  if (state?.status === 'failed')
    return <NotFoundPage title="This page could not be loaded." text="Please check your connection." onRetry={() => void ensure(key)} />
  if (state?.status !== 'ready') return <NotFoundPage />
  return (
    <main className="page">
      <article className={Article.article}>
        <header className={Article.head}>
          <h1 className={Article.title}>{state.data.title}</h1>
        </header>
        <div className={Prose.prose} dangerouslySetInnerHTML={{ __html: state.data.body }} />
      </article>
    </main>
  )
}
