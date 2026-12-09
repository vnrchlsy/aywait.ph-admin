import Link from 'next/link'
import type { AnchorHTMLAttributes, ButtonHTMLAttributes } from 'react'

export type ButtonVariant = 'primary' | 'report' | 'ghost' | 'danger-quiet'

const BASE =
  'inline-flex min-h-11 items-center justify-center border-[3px] border-line px-4 py-2.5 text-center text-sm font-black uppercase tracking-wide shadow-hard focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink active:translate-x-[2px] active:translate-y-[2px] active:shadow-none disabled:cursor-not-allowed disabled:opacity-50'

const VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-ink text-bg',
  report: 'bg-sign text-plate-ink',
  ghost: 'bg-surface text-ink',
  'danger-quiet': 'bg-surface text-ink',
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
