import type { ReactNode } from 'react'

export function AuthFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1fr_minmax(26rem,0.8fr)]">
      <div className="relative hidden bg-brand lg:block" aria-hidden>
        {/* the four hairlines that run through the website */}
        <div className="absolute inset-0 flex justify-evenly">
          {[0, 1, 2, 3].map((i) => (
            <span key={i} className="w-px bg-white/20" />
          ))}
        </div>
        <p className="absolute bottom-12 left-12 text-7xl leading-none font-semibold tracking-tight text-white">
          Make it
          <br />
          count.
        </p>
      </div>
      <div className="flex flex-col justify-center px-6 py-12 sm:px-16">
        <div className="mx-auto w-full max-w-sm animate-in">
          <title>{`${title} | TrustFort Admin`}</title>
          <img src="/logo.svg" alt="TrustFort" className="mb-14 h-8" />
          <h1 className="mb-8 text-4xl">{title}</h1>
          {children}
        </div>
      </div>
    </main>
  )
}
