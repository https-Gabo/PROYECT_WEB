'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bus, Ticket, MapPinPlus, Radio } from 'lucide-react';

interface NavbarProps {
  wsConnected?: boolean;
}

const NAV_ITEMS = [
  { href: '/', label: 'Comprar boletos', shortLabel: 'Boletos', icon: Bus },
  { href: '/boletos', label: 'Mis boletos', shortLabel: 'Mis boletos', icon: Ticket },
  { href: '/rutas', label: 'Gestión de rutas', shortLabel: 'Rutas', icon: MapPinPlus },
];

export function Navbar({ wsConnected }: NavbarProps) {
  const pathname = usePathname();

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-hairline bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8 2xl:max-w-[1440px]">
          <Link
            href="/"
            className="group flex min-w-0 items-center gap-2.5 focus:outline-none sm:gap-3"
          >
            <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink text-white transition-transform duration-200 group-hover:scale-105 sm:h-9 sm:w-9">
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
              >
                <path
                  d="M4 18L12 5L20 18"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="12" cy="17.5" r="2.7" fill="#FF4500" />
              </svg>
            </div>
            <div className="flex min-w-0 flex-col leading-none">
              <span className="truncate text-sm font-bold tracking-tight text-ink sm:text-[15px]">
                Chihuahueños
              </span>
              <span className="mt-0.5 font-mono text-[9px] uppercase tracking-[0.14em] text-slate sm:text-[10px]">
                S.A. de C.V.
              </span>
            </div>
          </Link>

          {/* Desktop & Tablet Navigation */}
          <nav
            aria-label="Navegación principal"
            className="hidden items-center gap-1 rounded-full border border-hairline bg-canvas/80 p-1 md:flex"
          >
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] font-semibold transition-all duration-200 ${
                    active
                      ? 'bg-ink text-white shadow-sm'
                      : 'text-slate hover:bg-white hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Live Connection Badge — Visible across all viewports */}
          <div className="flex shrink-0 items-center">
            {typeof wsConnected === 'boolean' ? (
              <div
                className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors sm:gap-2 sm:px-3 ${
                  wsConnected
                    ? 'border-emerald-200 bg-emerald-50/80 text-emerald-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                <span className="relative flex h-2 w-2">
                  {wsConnected && (
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex h-2 w-2 rounded-full ${
                      wsConnected ? 'bg-emerald-500' : 'bg-amber-500'
                    }`}
                  />
                </span>
                <span className="font-mono text-[10px] sm:text-[11px]">
                  {wsConnected ? 'EN VIVO' : 'SYNC'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 rounded-full border border-hairline bg-white px-2.5 py-1 text-[10px] font-medium text-slate sm:px-3 sm:text-[11px]">
                <Radio className="h-3 w-3 text-accent" />
                <span className="font-mono">MX · 24/7</span>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Native-Style Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-white/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-1.5 transition-colors ${
                  active ? 'text-accent' : 'text-slate hover:text-ink'
                }`}
              >
                <span
                  className={`flex h-7 w-11 items-center justify-center rounded-full transition-colors ${
                    active ? 'bg-accent-soft' : ''
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </span>
                <span className="text-[11px] font-semibold leading-none">
                  {item.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
