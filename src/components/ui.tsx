import Link from 'next/link';
import { Slot } from '@radix-ui/react-slot';
import { cva } from 'class-variance-authority';
import { ArrowUpRight, ChartNoAxesCombined, CircleAlert } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

const buttonStyle = cva('button', {
  variants: {
    variant: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      ghost: 'button-ghost',
      danger: 'button-danger',
    },
    size: { default: '', small: 'button-small' },
  },
  defaultVariants: { variant: 'primary', size: 'default' },
});
export function Button({
  asChild,
  variant,
  size,
  className,
  ...props
}: ComponentProps<'button'> & {
  asChild?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'default' | 'small';
}) {
  const Component = asChild ? Slot : 'button';
  return (
    <Component
      className={cn(buttonStyle({ variant, size }), className)}
      {...props}
    />
  );
}
export function Brand({ href = '/' }: { href?: string }) {
  return (
    <Link href={href} className="brand" aria-label="Wagearn home">
      <span className="brand-icon">
        <ChartNoAxesCombined size={19} strokeWidth={2.6} />
      </span>
      <span>
        Wagearn<span className="brand-dot">.</span>
      </span>
    </Link>
  );
}
export function Avatar({
  name,
  index = 0,
  path,
}: {
  name: string;
  index?: number;
  path?: string | null;
}) {
  return (
    <span
      className={`avatar avatar-${index % 5}`}
      title={name}
      style={
        path?.startsWith('https://')
          ? {
              backgroundImage: `url(${JSON.stringify(path)})`,
              color: 'transparent',
            }
          : undefined
      }
    >
      {name
        .split(' ')
        .slice(0, 2)
        .map((word) => word[0])
        .join('') || 'W'}
    </span>
  );
}
export function Empty({
  title,
  children,
  href,
  label,
}: {
  title: string;
  children?: ReactNode;
  href?: string;
  label?: string;
}) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <ChartNoAxesCombined size={22} />
      </span>
      <h3>{title}</h3>
      {children && <p>{children}</p>}
      {href && (
        <Button asChild variant="secondary">
          <Link href={href}>
            {label}
            <ArrowUpRight size={16} />
          </Link>
        </Button>
      )}
    </div>
  );
}
export function Notice({ children }: { children?: ReactNode }) {
  return children ? (
    <p className="notice" role="alert">
      <CircleAlert size={17} />
      {children}
    </p>
  ) : null;
}
export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  );
}
export function PageHeading({
  title,
  eyebrow,
  description,
  action,
}: {
  title: string;
  eyebrow?: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
  );
}
