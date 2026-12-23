import type { ComponentPropsWithoutRef } from 'react'
import { NavLink } from 'react-router'
import { CmsLink } from '@/cms/ui'

/** A menu item: a page of the site, marked while it is open, or another address. */
export function MenuLink({ to, className, activeClass, ...rest }: ComponentPropsWithoutRef<'a'> & { to: string; className: string; activeClass: string }) {
  if (!to.startsWith('/')) return <CmsLink to={to} className={className} {...rest} />
  return <NavLink to={to} end={to === '/'} className={({ isActive }) => (isActive ? `${className} ${activeClass}` : className)} {...rest} />
}
