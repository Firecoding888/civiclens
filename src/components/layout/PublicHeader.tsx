'use client';

import { MenuIcon, XIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuthSession } from '@/components/providers/AuthSessionProvider';
import { useModalScrollLock } from '@/components/providers/ModalScrollLockProvider';
import { Button } from '@/components/ui/button';
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { useI18n } from '@/lib/i18n/I18nProvider';
import { cn } from '@/lib/utils';
import { BrandMark } from './BrandMark';
import { LanguageToggle } from './LanguageToggle';
import { SkipToContentLink } from './SkipToContentLink';
import { UserSessionPill } from './UserSessionPill';

function isRouteActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function PublicHeader() {
  const { t } = useI18n();
  const { user } = useAuthSession();
  const pathname = usePathname() ?? '/';
  const [menuOpen, setMenuOpen] = useState(false);

  useModalScrollLock(menuOpen);

  const navItems = [
    { href: '/map', label: t.nav.map },
    { href: '/dashboard', label: t.nav.dashboard },
    { href: '/design-system', label: t.nav.designSystem },
  ];

  return (
    <>
      <SkipToContentLink />
      <header className="sticky top-0 z-40 h-16 w-full border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
          <Link
            href="/"
            aria-current={pathname === '/' ? 'page' : undefined}
            className="inline-flex min-h-12 md:min-h-9 items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <BrandMark />
          </Link>

          <nav aria-label="Primary" className="hidden md:flex items-center gap-6">
            {navItems.map((item) => {
              const isActive = isRouteActive(pathname, item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'relative inline-flex min-h-10 items-center text-[14px] leading-[1.5] font-semibold transition-colors rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                    isActive
                      ? 'text-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <span>{item.label}</span>
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 -bottom-px left-0 h-0.5 rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

        <div className="flex items-center gap-2 md:gap-3">
          <LanguageToggle />

          {user ? (
            <div className="hidden md:inline-flex">
              <UserSessionPill />
            </div>
          ) : (
            <Button
              asChild
              variant="outline"
              className="hidden md:inline-flex min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
            >
              <Link href="/sign-in">{t.nav.signIn}</Link>
            </Button>
          )}

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t.nav.openMenu}
                className="min-h-12 min-w-12 rounded-xl md:hidden"
              >
                <MenuIcon aria-hidden="true" className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" showCloseButton={false} className="w-[280px] p-0">
              <SheetHeader className="flex flex-row items-center justify-between border-b border-border px-4 py-3">
                <SheetTitle className="flex items-center">
                  <BrandMark />
                </SheetTitle>
                <SheetClose asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t.nav.closeMenu}
                    className="min-h-12 min-w-12 rounded-xl"
                  >
                    <XIcon aria-hidden="true" className="size-5" />
                  </Button>
                </SheetClose>
              </SheetHeader>
              <nav aria-label="Mobile navigation" className="flex flex-col gap-1 p-4">
                {navItems.map((item) => {
                  const isActive = isRouteActive(pathname, item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => setMenuOpen(false)}
                      className={cn(
                        'relative inline-flex min-h-12 items-center rounded-xl px-4 text-[16px] leading-[1.5] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
                        isActive
                          ? 'bg-primary/5 text-foreground'
                          : 'text-foreground hover:bg-muted',
                      )}
                    >
                      {isActive && (
                        <span
                          aria-hidden="true"
                          className="absolute top-2 bottom-2 left-0 w-1 rounded-full bg-primary"
                        />
                      )}
                      {item.label}
                    </Link>
                  );
                })}
                <div className="my-2 border-t border-border" />
                {user ? (
                  <div className="flex justify-start px-1 py-1">
                    <UserSessionPill
                      align="start"
                      className="w-full justify-between"
                      onActionComplete={() => setMenuOpen(false)}
                    />
                  </div>
                ) : (
                  <Button
                    asChild
                    variant="outline"
                    className="min-h-12 w-full justify-center rounded-xl text-[14px] leading-[1.5] font-semibold"
                  >
                    <Link href="/sign-in" onClick={() => setMenuOpen(false)}>
                      {t.nav.signIn}
                    </Link>
                  </Button>
                )}
              </nav>
            </SheetContent>
          </Sheet>
        </div>
        </div>
      </header>
    </>
  );
}
