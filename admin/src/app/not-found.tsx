import Link from 'next/link'

export default function NotFound() {
  return (
    <main className="grid min-h-[70dvh] place-content-center gap-6 px-6 text-center">
      <h1 className="text-4xl">This page does not exist.</h1>
      <Link href="/" className="font-semibold underline underline-offset-4 hover:text-brand">
        Go to the dashboard
      </Link>
    </main>
  )
}
