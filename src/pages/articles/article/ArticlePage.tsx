import { useRef } from 'react'
import { Link, useParams } from 'react-router'
import { useReveal } from '@/animations/useReveal'
import { ensure, useContentState } from '@/cms/store'
import { Photo } from '@/cms/ui'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import { longDate } from '../date'
import Prose from './Prose.module.css'
import Style from './ArticlePage.module.css'

export function ArticlePage() {
  const ref = useRef<HTMLElement>(null)
  const key = `articles/${useParams().slug ?? ''}` as const
  const state = useContentState(key)
  useReveal(ref, [key, state?.status])

  if (state?.status === 'failed')
    return <NotFoundPage title="This article could not be loaded." text="Please check your connection." onRetry={() => void ensure(key)} />
  if (state?.status !== 'ready') return <NotFoundPage title="Article not found." text="It may have been moved or removed." />

  const { data: article } = state
  const { author } = article
  return (
    <main ref={ref} className="page">
      <article className={Style.article}>
        <header className={Style.head}>
          <p className={Style.meta}>
            {article.category && <Link to={`/articles?category=${article.category.slug}`}>{article.category.name}</Link>}
            {article.published_at && <time dateTime={article.published_at}>{longDate(article.published_at)}</time>}
            <span>{article.reading_minutes} min read</span>
          </p>
          <h1 className={Style.title} data-reveal="title">
            {article.title}
          </h1>
          {article.subtitle && (
            <p className={Style.subtitle} data-reveal="rise">
              {article.subtitle}
            </p>
          )}
        </header>

        {article.cover && (
          <div className={Style.cover} data-reveal="image">
            <Photo media={article.cover} sizes="84vw" fetchPriority="high" />
          </div>
        )}

        {/* cleaned by the API when it is saved (backend/app/content/fields.py) */}
        <div className={Prose.prose} dangerouslySetInnerHTML={{ __html: article.body }} />

        <footer className={Style.foot}>
          {author && (
            <div className={Style.author}>
              {author.photo && <img src={author.photo.url} alt="" />}
              <p>
                <b>{author.name}</b>
                {author.role}
              </p>
              {author.bio && <p>{author.bio}</p>}
            </div>
          )}
          {article.tags.length > 0 && (
            <ul className={Style.tags} aria-label="Tags">
              {article.tags.map((t) => (
                <li key={t.slug}>
                  <Link to={`/articles?tag=${t.slug}`}>{t.name}</Link>
                </li>
              ))}
            </ul>
          )}
          <Link to="/articles" className={Style.back}>
            ← All articles
          </Link>
        </footer>
      </article>
    </main>
  )
}
