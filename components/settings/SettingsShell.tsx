"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Laptop, ListChecks, Palette, Shapes } from "lucide-react";

import { Notification02, Settings01 } from "@/assets/icons";
import { AdminTopNav } from "@/components/AdminTopNav";
import {
  SettingsProvider,
  useSettings,
} from "@/components/settings/SettingsContext";
import { Badge } from "@/components/ui/badge";
import { InfoNote } from "@/components/ui/info-note";
import { SearchField } from "@/components/ui/search-field";
import { SuccessToast } from "@/components/ui/toast";
import {
  searchSettings,
  settingsBasePath,
  settingsNavItems,
  settingsSearchEntries,
  type SettingsSearchEntry,
} from "@/lib/settings";
import { cn } from "@/lib/utils";

export type ShellNavItem = {
  key: string;
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** No backend yet: the menu marks it and the page shows read-only. */
  comingSoon?: boolean;
};

const navIcons: Record<
  (typeof settingsNavItems)[number]["key"],
  ShellNavItem["icon"]
> = {
  general: Settings01,
  appearance: Palette,
  learning: Shapes,
  roles: ListChecks,
  notifications: Notification02,
  system: Laptop,
};

const defaultNavItems: ShellNavItem[] = settingsNavItems.map((item) => ({
  ...item,
  icon: navIcons[item.key],
}));

/* The settings layout: title, search, side menu and page. The profile area
   and the platform admin's settings reuse it with their own title,
   breadcrumb, menu and search entries. */
export function SettingsShell({
  title = "Settings",
  href = settingsBasePath,
  navItems = defaultNavItems,
  searchEntries = settingsSearchEntries,
  topNav,
  children,
}: {
  title?: string;
  href?: string;
  navItems?: ShellNavItem[];
  searchEntries?: SettingsSearchEntry[];
  topNav?: React.ReactNode;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <SettingsProvider>
      {topNav ?? (
        <AdminTopNav breadcrumb={["Overview", { label: title, href }]} />
      )}
      <main className="min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8">
        <div className="grid gap-x-16 gap-y-6 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-y-10 xl:gap-x-25">
          <h1 className="self-center text-2xl font-semibold text-text-primary">
            {title}
          </h1>
          <SettingsSearch entries={searchEntries} />
          <SettingsNav label={title} items={navItems} />
          <SettingsContent items={navItems}>{children}</SettingsContent>
        </div>
      </main>
      <SettingsToast />
    </SettingsProvider>
  );
}

function SettingsNav({
  label,
  items,
}: {
  label: string;
  items: ShellNavItem[];
}) {
  const pathname = usePathname();

  return (
    <nav
      aria-label={label}
      className="-mx-4 flex gap-1 self-start overflow-x-auto px-4 lg:sticky lg:top-22 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
    >
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = activeItem([item], pathname) !== undefined;
        return (
          <Link
            key={item.key}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex h-11 shrink-0 items-center gap-2.5 rounded-lg px-3 font-work text-sm font-medium whitespace-nowrap text-text-primary transition-colors hover:bg-surface-subtle",
              isActive && "bg-surface-subtle",
            )}
          >
            <Icon className="size-4 shrink-0" />
            {item.title}
            {item.comingSoon && (
              <Badge variant="light" className="ml-auto">
                Soon
              </Badge>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

function activeItem(items: ShellNavItem[], pathname: string) {
  return items.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
}

/* Sections without a backend stay visible for the demo, but can't be changed. */
function SettingsContent({
  items,
  children,
}: {
  items: ShellNavItem[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  if (!activeItem(items, pathname)?.comingSoon) {
    return <div className="min-w-0">{children}</div>;
  }

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <InfoNote title="Coming soon">
        <p>
          You can preview these settings, but they can&apos;t be changed yet.
        </p>
      </InfoNote>
      <div inert className="opacity-60 select-none">
        {children}
      </div>
    </div>
  );
}

function SettingsSearch({ entries }: { entries: SettingsSearchEntry[] }) {
  const [query, setQuery] = React.useState("");
  const results = searchSettings(query, entries);
  const isSearching = query.trim().length > 0;

  return (
    <div className="relative w-full max-w-118">
      <SearchField
        value={query}
        onValueChange={setQuery}
        placeholder="Search settings"
      />

      {isSearching && (
        <div className="absolute inset-x-0 top-full z-20 mt-1.5 max-h-80 overflow-y-auto rounded-lg bg-surface-default py-2 font-work shadow-[0_2px_6px_rgb(0_0_0/0.19),0_0_1px_rgb(0_0_0/0.25)]">
          {results.length === 0 ? (
            <p className="px-4 py-2 text-sm text-text-muted">
              No settings match &ldquo;{query.trim()}&rdquo;.
            </p>
          ) : (
            <ul>
              {results.map((result) => (
                <li key={`${result.section}-${result.label}`}>
                  <Link
                    href={result.href}
                    onClick={() => setQuery("")}
                    className="flex min-h-10 items-center justify-between gap-3 px-4 py-1.5 text-sm text-text-primary hover:bg-brand-100 focus-visible:bg-brand-100 focus-visible:outline-none"
                  >
                    {result.label}
                    <span className="text-xs text-text-muted">
                      {result.section}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

function SettingsToast() {
  const { toast, setToast } = useSettings();
  const dismiss = React.useCallback(() => setToast(null), [setToast]);

  if (!toast) return null;
  return (
    <SuccessToast
      title={toast.title}
      message={toast.message}
      onDismiss={dismiss}
    />
  );
}
