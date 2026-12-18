import { Link } from 'react-router'

export function NotFoundPage() {
  return (
    <main className="page">
      <h1 className="section-title">404</h1>
      <p className="lead">This page does not exist.</p>
      <Link to="/">Go home</Link>
    </main>
  )
}
