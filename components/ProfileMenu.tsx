"use client";

import Link from "next/link";
import { Menu } from "@base-ui/react/menu";
import { useQuery } from "@tanstack/react-query";
import { Bell } from "lucide-react";

import {
  CustomerService01,
  HelpCircle,
  Logout01,
  Settings01,
  User,
} from "@/assets/icons";
import { feedbackForms, useFeedbackForms } from "@/components/FeedbackDialog";
import { PersonAvatar } from "@/components/PersonAvatar";
import { usePushMenuItem } from "@/components/PushNotifications";
import { Skeleton } from "@/components/ui/skeleton";
import { sessionQuery } from "@/lib/session-query";
import { useSignOut } from "@/lib/use-sign-out";
import { cn } from "@/lib/utils";
import type { Role } from "@/lib/auth";

const roleLabels: Record<Role, string> = {
  PLATFORM_ADMIN: "Program Admin",
  SUPERADMIN: "Super Admin",
  INSTRUCTOR: "Instructor",
  MENTOR: "Mentor",
  STUDENT: "Student",
};

const itemClass =
  "flex h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-neutral-800 outline-none transition-colors data-[highlighted]:bg-neutral-100";

const popupClass =
  "origin-[var(--transform-origin)] rounded-3xl border border-neutral-100 bg-white p-3 shadow-[0_8px_24px_rgba(16,24,40,0.08)] outline-none transition-[transform,opacity] duration-150 data-[ending-style]:scale-95 data-[ending-style]:opacity-0 data-[starting-style]:scale-95 data-[starting-style]:opacity-0";

/* Each area's help center. The platform admin runs the product, so has none. */
const helpPaths: Record<string, string> = {
  "/admin": "/admin/help",
  "/student": "/student/profile/help",
  "/mentor": "/mentor/settings/help",
  "/instructor": "/instructor/settings/help",
};

/*
 * The signed-in user in the top nav. Clicking opens the account menu, which
 * holds the only sign-out action in the area and the feedback forms.
 */
export function ProfileMenu({
  basePath,
  profileHref = `${basePath}/profile`,
  showSettings = true,
}: {
  basePath: string;
  /* Where Profile goes, when it isn't `${basePath}/profile`. */
  profileHref?: string;
  /* Off where Profile already opens the settings page. */
  showSettings?: boolean;
}) {
  const { data: session, isPending } = useQuery(sessionQuery());
  const signOut = useSignOut();
  const pushItem = usePushMenuItem();
  const feedback = useFeedbackForms();
  const helpPath = helpPaths[basePath];
  const user = session?.user;
  const name = user?.displayName ?? user?.name ?? "Account";
  const avatar = (
    <PersonAvatar name={name} src={user?.image} colorKey={user?.id} size={36} />
  );

  return (
    <>
      <Menu.Root>
        <Menu.Trigger
          disabled={isPending}
          className="flex items-center gap-2.5 rounded-lg text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-primary cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50"
        >
          {isPending ? (
            <Skeleton className="size-[36px] rounded-full" />
          ) : (
            avatar
          )}
          {isPending ? (
            <div className="hidden flex-col gap-1 sm:flex">
              <Skeleton className="h-4 w-20" />
              <Skeleton className="h-3 w-14" />
            </div>
          ) : (
            <div className="hidden flex-col sm:flex">
              <span className="font-work text-sm font-medium tracking-[-0.14px] text-text-primary">
                {name}
              </span>
              <span className="font-work text-[13px] leading-[18px] text-text-secondary">
                {user ? roleLabels[user.role] : "Not signed in"}
              </span>
            </div>
          )}
        </Menu.Trigger>

        <Menu.Portal>
          <Menu.Positioner
            side="bottom"
            align="end"
            sideOffset={8}
            className="z-50"
          >
            <Menu.Popup className={cn("w-72", popupClass)}>
              <div className="mb-2 flex items-center gap-3 rounded-2xl border border-neutral-200 p-3">
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-work text-sm font-medium text-neutral-800">
                    {name}
                  </span>
                  {user?.email && (
                    <span className="mt-0.5 truncate font-work text-sm text-neutral-400">
                      {user.email}
                    </span>
                  )}
                </div>
                {avatar}
              </div>

              <MenuLink href={profileHref} icon={User}>
                Profile
              </MenuLink>
              <Menu.SubmenuRoot>
                <Menu.SubmenuTrigger
                  openOnHover
                  className={cn(itemClass, "data-popup-open:bg-neutral-100")}
                >
                  <HelpCircle className="h-5 w-5 shrink-0" />
                  Help &amp; Feedback
                </Menu.SubmenuTrigger>
                <Menu.Portal>
                  <Menu.Positioner
                    side="left"
                    align="start"
                    sideOffset={12}
                    className="z-50"
                  >
                    <Menu.Popup className={cn("w-64", popupClass)}>
                      {helpPath && (
                        <MenuLink href={helpPath} icon={CustomerService01}>
                          Help center
                        </MenuLink>
                      )}
                      {feedbackForms.map(({ kind, label, icon: Icon }) => (
                        <Menu.Item
                          key={kind}
                          onClick={() => feedback.open(kind)}
                          className={itemClass}
                        >
                          <Icon className="h-5 w-5 shrink-0" />
                          {label}
                        </Menu.Item>
                      ))}
                    </Menu.Popup>
                  </Menu.Positioner>
                </Menu.Portal>
              </Menu.SubmenuRoot>
              {showSettings && (
                <MenuLink href={`${basePath}/settings`} icon={Settings01}>
                  Settings
                </MenuLink>
              )}
              {pushItem && (
                <Menu.Item
                  disabled={pushItem.disabled}
                  onClick={pushItem.onClick}
                  className={cn(itemClass, "data-[disabled]:opacity-50")}
                >
                  <Bell className="h-5 w-5 shrink-0" />
                  {pushItem.label}
                </Menu.Item>
              )}

              <Menu.Separator className="my-2 h-px bg-neutral-200" />

              <Menu.Item
                closeOnClick={false}
                disabled={signOut.isPending}
                onClick={() => signOut.mutate()}
                className={cn(
                  itemClass,
                  "text-text-error data-[disabled]:opacity-50 data-[highlighted]:bg-surface-error-badge",
                )}
              >
                <Logout01 className="h-5 w-5 shrink-0" />
                {signOut.isPending ? "Signing out…" : "Sign out"}
              </Menu.Item>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>

      {feedback.element}
    </>
  );
}

function MenuLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
}) {
  return (
    <Menu.LinkItem render={<Link href={href} />} className={itemClass}>
      <Icon className="h-5 w-5 shrink-0" />
      {children}
    </Menu.LinkItem>
  );
}
