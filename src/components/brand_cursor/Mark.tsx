import S from './shared.module.css'

/** Brand logo if there is one, otherwise the name set in bold. */
export function Mark({ name, logo, className }: { name: string; logo?: string; className?: string }) {
  return logo ? (
    <img className={`${S.logo} ${className ?? ''}`} src={logo} alt="" draggable={false} />
  ) : (
    <strong className={`${S.name} ${className ?? ''}`}>{name}</strong>
  )
}

export const pad = (n: number) => String(n).padStart(2, '0')
