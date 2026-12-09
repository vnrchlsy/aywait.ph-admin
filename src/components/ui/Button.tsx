import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'report' | 'ghost' | 'danger-quiet'

const BASE =
  'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-2.5 text-center text-sm font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-blue text-white dark:text-plate-ink',
  report: 'bg-sun text-navy shadow-[0_3px_0_var(--c-navy)]',
  ghost: 'border-[1.5px] border-line bg-transparent font-bold text-ink',
  'danger-quiet': 'border-[1.5px] border-line bg-transparent font-bold text-ink',
}

type CommonProps = { variant?: ButtonVariant }
type LinkProps = CommonProps &
  AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
type NativeProps = CommonProps & ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined }

export function Button(props: LinkProps | NativeProps) {
  const { variant = 'primary', className = '', ...rest } = props
  const cls = `${BASE} ${VARIANTS[variant]} ${className}`

  if (typeof rest.href === 'string') {
    return <Link {...(rest as AnchorHTMLAttributes<HTMLAnchorElement> & { href: string })} className={cls} />
  }
  const { href: _href, ...btn } = rest as ButtonHTMLAttributes<HTMLButtonElement> & { href?: undefined }
  void _href
  return <button type="button" {...btn} className={cls} />
}
