import type { ComponentProps, ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'
export function Button({ className = '', ...props }: ComponentProps<'button'>) {
  return <button type="button" className={'button ' + className} {...props} />
}
export function Input(props: ComponentProps<'input'>) {
  return <input {...props} />
}
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tooltip">
      {children}
      <span role="tooltip">{label}</span>
    </span>
  )
}
export function IconButton({
  label,
  icon: Icon,
  onClick,
}: {
  label: string
  icon: LucideIcon
  onClick: () => void
}) {
  return (
    <Tooltip label={label}>
      <Button aria-label={label} onClick={onClick}>
        <Icon />
      </Button>
    </Tooltip>
  )
}
export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return <section className={'card ' + className} {...props} />
}
export function Heading({
  icon: Icon,
  title,
  children,
}: {
  icon: LucideIcon
  title: string
  children?: ReactNode
}) {
  return (
    <header className="heading flex items-center justify-between">
      <h2 className="flex items-center">
        <Icon />
        {title}
      </h2>
      {children}
    </header>
  )
}
export function NavItem({
  icon: Icon,
  label,
  active,
  ...props
}: ComponentProps<'a'> & { icon: LucideIcon; label: string; active: boolean }) {
  return (
    <a
      className="nav-item"
      aria-label={label}
      title={label}
      aria-current={active ? 'page' : undefined}
      {...props}
    >
      <Icon />
      <span>{label}</span>
    </a>
  )
}
