import './HamburgerButton.css'

interface HamburgerButtonProps {
  open: boolean
  onToggle: () => void
}

export function HamburgerButton({ open, onToggle }: HamburgerButtonProps) {
  return (
    <button
      type="button"
      className={open ? 'hamburger is-open' : 'hamburger'}
      aria-label={open ? 'Close menu' : 'Open menu'}
      aria-expanded={open}
      onClick={onToggle}
    >
      <span className="hamburger__line" />
      <span className="hamburger__line" />
    </button>
  )
}
