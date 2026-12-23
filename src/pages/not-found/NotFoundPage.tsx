import { Link } from 'react-router'
import Style from './NotFoundPage.module.css'

interface Props {
  title?: string
  text?: string
  /** the page exists but could not be loaded */
  onRetry?: () => void
}

export function NotFoundPage({ title = 'Page not found.', text = 'The address may have changed.', onRetry }: Props) {
  return (
    <main className={`page ${Style.page}`}>
      <h1 className={Style.title}>{title}</h1>
      <p className={Style.text}>{text}</p>
      <p className={Style.links}>
        {onRetry && (
          <button type="button" onClick={onRetry}>
            Try again
          </button>
        )}
        <Link to="/">Go to the homepage</Link>
        <Link to="/works">See our work</Link>
      </p>
    </main>
  )
}
