'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  ChevronDown,
  CirclePlus,
  LayoutDashboard,
  LineChart,
  LogOut,
  Menu,
  Moon,
  ReceiptText,
  Settings,
  Sun,
  Trophy,
  UsersRound,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Brand, Avatar, Button } from './ui';
import { logout } from '@/app/auth/actions';
import { changeTheme } from '@/app/actions';

const nav = [
  { label: 'Overview', href: '/dashboard', icon: LayoutDashboard },
  { label: 'Challenges', href: '/competitions', icon: Trophy },
  { label: 'Ledger', href: '/ledger', icon: ReceiptText },
  { label: 'Analytics', href: '/analytics', icon: LineChart },
  { label: 'Friends', href: '/friends', icon: UsersRound },
  { label: 'Notifications', href: '/notifications', icon: Bell },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export function AppShell({
  children,
  displayName,
  username,
  avatar,
  dark = false,
  demo = false,
  demoView,
  unread = 0,
}: {
  children: ReactNode;
  displayName: string;
  username: string;
  avatar?: string | null;
  dark?: boolean;
  demo?: boolean;
  demoView?: string;
  unread?: number;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const demoRoutes: Record<string, string> = {
    '/dashboard': '/demo',
    '/competitions': '/demo?view=challenges',
    '/ledger': '/demo?view=ledger',
    '/analytics': '/demo?view=analytics',
  };
  const currentDemoRoutes: Record<string, string> = {
    challenges: '/competitions',
    'earning-days': '/competitions',
    ledger: '/ledger',
    analytics: '/analytics',
    wrapped: '/competitions',
  };
  const active = demo
    ? (currentDemoRoutes[demoView ?? ''] ?? '/dashboard')
    : path;
  return (
    <div className="workspace" data-theme={dark ? 'dark' : 'light'}>
      <a className="skip-link" href="#workspace-main">
        Skip to content
      </a>
      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`}>
        <div className="sidebar-brand">
          <Brand href={demo ? '/' : '/dashboard'} />
          <button
            type="button"
            className="icon-button mobile-only"
            onClick={() => setOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>
        <div className="sidebar-label">WORKSPACE</div>
        <nav aria-label="Workspace navigation">
          {nav.map(({ label, href, icon: Icon }) => (
            <Link
              href={
                demo
                  ? (demoRoutes[href] ??
                    `/login?next=${encodeURIComponent(href)}`)
                  : href
              }
              key={href}
              aria-current={
                active === href || active.startsWith(`${href}/`)
                  ? 'page'
                  : undefined
              }
              onClick={() => setOpen(false)}
            >
              <Icon size={18} />
              {label}
              {href === '/notifications' && unread > 0 && (
                <span className="sidebar-count">{unread}</span>
              )}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          {demo ? (
            <Button asChild>
              <Link href="/signup">
                Create an account <CirclePlus size={16} />
              </Link>
            </Button>
          ) : (
            <form action={logout}>
              <Button variant="ghost" type="submit">
                <LogOut size={17} /> Sign out
              </Button>
            </form>
          )}
        </div>
      </aside>
      <div className="workspace-main">
        <header className="workspace-top">
          <div className="top-left">
            <button
              type="button"
              className="icon-button mobile-only"
              aria-expanded={open}
              aria-label="Open navigation"
              onClick={() => setOpen(!open)}
            >
              <Menu size={22} />
            </button>
            <span>
              {demo
                ? 'Interactive demo'
                : (nav.find(
                    (item) =>
                      active === item.href ||
                      active.startsWith(`${item.href}/`),
                  )?.label ?? 'Wagearn')}
            </span>
            {demo && <span className="status demo-status">Fictional data</span>}
          </div>
          <div className="top-actions">
            {!demo && (
              <form action={changeTheme}>
                <input
                  type="hidden"
                  name="theme"
                  value={dark ? 'light' : 'dark'}
                />
                <button
                  type="submit"
                  className="icon-button"
                  aria-label={dark ? 'Use light theme' : 'Use dark theme'}
                >
                  {dark ? <Sun size={18} /> : <Moon size={18} />}
                </button>
              </form>
            )}
            <Button asChild size="small">
              <Link href={demo ? '/signup?next=/ledger/new' : '/ledger/new'}>
                <CirclePlus size={16} />
                <span>Log earnings</span>
              </Link>
            </Button>
            <Link
              href={demo ? '/signup' : '/settings'}
              className="top-profile"
              title={username}
            >
              <Avatar name={displayName} path={avatar} />
              <ChevronDown size={14} />
            </Link>
          </div>
        </header>
        <main id="workspace-main" className="workspace-content">
          {children}
        </main>
      </div>
    </div>
  );
}
