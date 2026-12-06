"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@acme/ui";

import { useSavedIds } from "~/lib/reader-state";
import { Icon } from "./icon";

/**
 * The web reader's chrome. The phone's tab bar becomes a top bar: a browser
 * already has a back button and a scroll position, so what it needs from us
 * is a way home and a way to the saved list.
 */
export function SiteBar() {
  const pathname = usePathname();
  const { ids, ready } = useSavedIds();
  const onSaved = pathname.startsWith("/browse/saved");
  const onBrowse = !onSaved && pathname.startsWith("/browse");

  return (
    <header className="bg-night/90 border-chrome sticky top-0 z-30 border-b backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-3 px-4 md:gap-6 md:px-8">
        <Link
          href="/browse"
          className="font-display text-ink-night shrink-0 text-[21px] font-bold tracking-[-0.02em] no-underline"
        >
          Billion
        </Link>
        {/* On a phone the links scroll inside the bar rather than widening the page. */}
        <nav
          className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto [scrollbar-width:none]"
          aria-label="Reader"
        >
          <NavLink href="/browse" active={onBrowse}>
            Browse
          </NavLink>
          <NavLink href="/local" active={pathname.startsWith("/local")}>
            Local
          </NavLink>
          <NavLink href="/rankings" active={pathname.startsWith("/rankings")}>
            Rankings
          </NavLink>
          <NavLink href="/browse/saved" active={onSaved}>
            <Icon
              name={onSaved ? "bookmarkFill" : "bookmark"}
              size={15}
              className="md:hidden"
            />
            <span className="hidden md:inline">Saved</span>
            {ready && ids.length > 0 ? (
              <span className="bg-pill-on text-ink-night rounded-full px-[7px] py-px text-[11px] font-bold tabular-nums">
                {ids.length}
              </span>
            ) : null}
          </NavLink>
        </nav>
        <Link
          href="/"
          className="border-card-border text-ink-night hover:bg-slate shrink-0 rounded-full border px-3 py-[7px] font-sans text-[13px] font-semibold whitespace-nowrap no-underline transition-colors md:px-4"
        >
          <span className="hidden sm:inline">Get the app</span>
          <span className="sm:hidden">Get app</span>
        </Link>
      </div>
    </header>
  );
}

function NavLink({
  href,
  active,
  children,
}: {
  href: string;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex shrink-0 items-center gap-[6px] rounded-[10px] px-2 py-[7px] font-sans text-[14px] font-semibold no-underline transition-colors md:px-3",
        active
          ? "text-spark bg-[rgba(212,175,55,0.10)]"
          : "text-quiet hover:text-ink-night",
      )}
    >
      {children}
    </Link>
  );
}
