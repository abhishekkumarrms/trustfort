import type { Contents } from './types'

/** The content key for a page of the article list: /articles?page=2&category=events */
export function articleListKey(params: URLSearchParams): keyof Contents & `articles?${string}` {
  const wanted = new URLSearchParams({ page: String(Math.max(1, Number.parseInt(params.get('page') ?? '', 10) || 1)) })
  for (const name of ['category', 'tag']) {
    const value = params.get(name)
    if (value) wanted.set(name, value)
  }
  return `articles?${wanted}`
}
