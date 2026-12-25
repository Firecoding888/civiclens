'use client';

import {
  LayoutDashboardIcon,
  MapIcon,
  MenuIcon,
  PaletteIcon,
  PlusCircleIcon,
  ShieldCheckIcon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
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
import { LocalDemoPill } from './LocalDemoPill';
import { SkipToContentLink } from './SkipToContentLink';
import { UserSessionPill } from './UserSessionPill';

export interface DashboardShellProps {
  isDemoMode: boolean;
  activePath: string;
  pageTitle?: string;
  showHeaderCta?: boolean;
  children: React.ReactNode;
}

export function DashboardShell({
  isDemoMode,
  activePath,
  pageTitle,
  showHeaderCta = true,
  children,
}: DashboardShellProps) {
  const { t } = useI18n();
  const { user } = useAuthSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useModalScrollLock(sidebarOpen);

  const navItems = [
    { href: '/dashboard', label: t.nav.dashboard, icon: LayoutDashboardIcon },
    { href: '/report', label: t.nav.reportIssue, icon: PlusCircleIcon },
    { href: '/map', label: t.nav.map, icon: MapIcon },
    { href: '/moderator', label: t.nav.moderator, icon: ShieldCheckIcon },
    { href: '/design-system', label: t.nav.designSystem, icon: PaletteIcon },
  ];

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav aria-label="Dashboard navigation" className="flex flex-col gap-1 px-3 py-4">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activePath === item.href;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={isActive ? 'page' : undefined}
            className={cn(
              'relative flex min-h-11 items-center gap-3 rounded-xl px-3 text-[14px] leading-[1.5] font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
              isActive
                ? 'bg-primary/5 text-foreground'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground',
            )}
          >
            {isActive && (
              <span
                aria-hidden="true"
                className="absolute left-0 top-2 bottom-2 w-1 rounded-full bg-primary"
              />
            )}
            <Icon aria-hidden="true" className={cn('size-4 shrink-0', isActive && 'text-primary')} />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <SkipToContentLink />
      <div className="min-h-screen w-full overflow-x-clip bg-background lg:flex">
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[240px] lg:shrink-0 lg:flex-col border-r border-border bg-card">
        <div className="flex h-16 items-center border-b border-border px-5">
          <Link
            href="/"
            className="inline-flex items-center rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            <BrandMark />
          </Link>
        </div>

        <div className="flex-1 overflow-y-auto" data-lenis-prevent>
          {renderNavLinks()}
        </div>

        <div className="border-t border-border p-4">
          <LocalDemoPill isDemoMode={isDemoMode} />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col overflow-x-clip">
        <header className="sticky top-0 z-30 h-16 w-full border-b border-border bg-card/95 backdrop-blur-sm">
          <div className="flex h-full items-center justify-between gap-3 px-4 md:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <Sheet open={sidebarOpen} onOpenChange={setSidebarOpen}>
                <SheetTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={t.nav.openMenu}
                    className="min-h-12 min-w-12 rounded-xl lg:hidden"
                  >
                    <MenuIcon aria-hidden="true" className="size-5" />
                  </Button>
                </SheetTrigger>
                <SheetContent side="left" showCloseButton={false} className="w-[260px] p-0">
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
                  <div
                    className="flex flex-1 flex-col justify-between overflow-y-auto"
                    data-lenis-prevent
                  >
                    {renderNavLinks(() => setSidebarOpen(false))}
                    <div className="space-y-3 border-t border-border p-4">
                      {user && (
                        <UserSessionPill
                          align="start"
                          className="w-full justify-between"
                          onActionComplete={() => setSidebarOpen(false)}
                        />
                      )}
                      <LocalDemoPill isDemoMode={isDemoMode} />
                    </div>
                  </div>
                </SheetContent>
              </Sheet>

              {pageTitle ? (
                <h1 className="truncate font-display text-[24px] leading-[1.3] font-semibold text-foreground">
                  {pageTitle}
                </h1>
              ) : (
                <span className="lg:hidden">
                  <BrandMark />
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2 md:gap-3">
              <LanguageToggle />
              {user ? (
                <div className="hidden sm:inline-flex">
                  <UserSessionPill />
                </div>
              ) : (
                <Button
                  asChild
                  variant="outline"
                  className="hidden sm:inline-flex min-h-10 rounded-xl px-4 text-[14px] leading-[1.5] font-semibold"
                >
                  <Link href="/sign-in">{t.nav.signIn}</Link>
                </Button>
              )}
              {showHeaderCta && (
                <Button
                  asChild
                  className="hidden sm:inline-flex min-h-10 rounded-xl bg-primary px-4 text-[14px] leading-[1.5] font-semibold text-primary-foreground hover:bg-primary-hover"
                >
                  <Link href="/report">{t.nav.reportIssue}</Link>
                </Button>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="flex-1 p-4 md:p-6 lg:p-8 focus:outline-none">
          {children}
        </main>
      </div>
    </div>
    </>
  );
}
