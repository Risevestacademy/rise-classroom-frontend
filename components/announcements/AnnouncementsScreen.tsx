"use client";

import * as React from "react";
import { Menu } from "@base-ui/react/menu";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone } from "lucide-react";

import {
  ArrowDown01,
  Attachment,
  Calendar03,
  File01,
  Marketing,
  MoreHorizontal,
  Track,
  UserMultiple,
} from "@/assets/icons";
import {
  CreateAnnouncementDialog,
  type AudienceOptions,
} from "@/components/announcements/CreateAnnouncementDialog";
import {
  actionsMenuItemClass,
  actionsMenuPopupClass,
} from "@/components/MentorActionsMenu";
import { Badge } from "@/components/ui/badge";
import { DeleteConfirmDialog } from "@/components/ui/delete-confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { SelectInput } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { SuccessToast } from "@/components/ui/toast";
import { adminQueries } from "@/lib/admin";
import {
  announcementQueries,
  audienceLabel,
  dateRanges,
  deleteAnnouncement,
  inDateRange,
  matchesAudience,
  publishAnnouncement,
  publishedLabel,
  type Announcement,
  type AudienceFilter,
  type AudienceNames,
  type DateRange,
} from "@/lib/announcements";
import { apiFileHref } from "@/lib/api";
import { profileQueries } from "@/lib/profile";
import { pickCohort } from "@/lib/selected-cohort-pick";
import { useStoredCohortId } from "@/lib/selected-cohort";
import { useTabParam } from "@/lib/use-tab-param";
import { cn, formatFileSize } from "@/lib/utils";

const tabs = [
  { value: "all", label: "All announcements", icon: Track },
  { value: "published", label: "Published", icon: Marketing, status: "PUBLISHED" },
  { value: "drafts", label: "Drafts", icon: File01, status: "DRAFT" },
] as const;

const chevron = <ArrowDown01 className="size-4" />;

type Option = { value: string; label: string };

/**
 * Who the sender can announce to, and the names to label announcements with.
 * Admins pick from every cohort and active track; mentors from the cohorts
 * and tracks they're assigned to.
 */
function useAudience(sender: "admin" | "mentor") {
  const isAdmin = sender === "admin";
  const me = useQuery(profileQueries.me());
  const cohorts = useQuery({ ...adminQueries.cohorts(), enabled: isAdmin });
  const tracks = useQuery({ ...adminQueries.tracks(), enabled: isAdmin });
  const storedCohortId = useStoredCohortId();

  if (isAdmin) {
    const cohortList = cohorts.data ?? [];
    const activeTracks = (tracks.data ?? []).filter((t) => t.status === "ACTIVE");
    return {
      me: me.data,
      names: {
        cohorts: new Map(cohortList.map((c) => [c.id, c.name])),
        tracks: new Map((tracks.data ?? []).map((t) => [t.id, t.name])),
      } satisfies AudienceNames,
      options: {
        cohorts: cohortList.map((c) => ({ value: c.id, label: c.name })),
        tracksFor: () => activeTracks.map((t) => ({ value: t.id, label: t.name })),
        wholeCohort: true,
        defaultCohortId: pickCohort(cohortList, storedCohortId)?.id,
      } satisfies AudienceOptions,
    };
  }

  const memberships = (me.data?.memberships ?? []).filter(
    (m) => m.cohort && m.track,
  );
  const unique = (items: Option[]) => [
    ...new Map(items.map((item) => [item.value, item])).values(),
  ];
  return {
    me: me.data,
    names: {
      cohorts: new Map(memberships.map((m) => [m.cohort!.id, m.cohort!.name])),
      tracks: new Map(memberships.map((m) => [m.track!.id, m.track!.name])),
    } satisfies AudienceNames,
    options: {
      cohorts: unique(
        memberships.map((m) => ({ value: m.cohort!.id, label: m.cohort!.name })),
      ),
      tracksFor: (cohortId: string) =>
        unique(
          memberships
            .filter((m) => m.cohort!.id === cohortId)
            .map((m) => ({ value: m.track!.id, label: m.track!.name })),
        ),
      wholeCohort: false,
    } satisfies AudienceOptions,
  };
}

/** The Announcements page: published and draft announcements, and filters. */
export function AnnouncementsScreen({
  sender,
  description,
  emptyDescription,
}: {
  sender: "admin" | "mentor";
  description: string;
  emptyDescription: string;
}) {
  const [tab, setTab] = useTabParam(tabs);
  const [audience, setAudience] = React.useState<AudienceFilter>("all");
  const [range, setRange] = React.useState<DateRange>("all");
  const [toast, setToast] = React.useState<{ message: string; error?: boolean } | null>(
    null,
  );
  const dismissToast = React.useCallback(() => setToast(null), []);
  const list = useQuery(announcementQueries.list());
  const { me, names, options } = useAudience(sender);

  const announcements = list.data ?? [];
  const current = tabs.find((item) => item.value === tab);
  const visible = announcements.filter(
    (item) =>
      (!current || !("status" in current) || item.status === current.status) &&
      matchesAudience(item, audience) &&
      inDateRange(item.publishedAt ?? item.createdAt, range),
  );
  const filtered = tab !== "all" || audience !== "all" || range !== "all";

  const audienceOptions: { value: AudienceFilter; label: string }[] = [
    { value: "all", label: "All audiences" },
    ...[...names.cohorts].map(([id, name]) => ({
      value: `cohort:${id}` as const,
      label: name,
    })),
    ...[...names.tracks].map(([id, name]) => ({
      value: `track:${id}` as const,
      label: `${name} track`,
    })),
  ];

  return (
    <main className="min-w-0 flex-1 px-4 pt-6 pb-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-text-primary">
            Announcements
          </h1>
          <p className="mt-1 text-sm text-text-secondary">{description}</p>
        </div>
        <CreateAnnouncementDialog
          audience={options}
          onSaved={(message) => setToast({ message })}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:mt-10 lg:grid-cols-[236px_minmax(0,1fr)] lg:gap-x-10 xl:grid-cols-[236px_minmax(0,1fr)_254px] xl:gap-x-6">
        <nav
          aria-label="Announcement status"
          className="-mx-4 flex gap-1 self-start overflow-x-auto px-4 lg:row-span-2 lg:mx-0 lg:flex-col lg:overflow-visible lg:px-0"
        >
          {tabs.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              aria-current={tab === value ? "page" : undefined}
              onClick={() => setTab(value)}
              className={cn(
                "flex h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-lg px-3 text-sm font-medium whitespace-nowrap text-text-primary transition-colors hover:bg-surface-subtle",
                tab === value && "bg-surface-subtle",
              )}
            >
              <Icon className="size-4 shrink-0" />
              {label}
            </button>
          ))}
        </nav>

        <section
          aria-label="Filters"
          className="flex flex-col gap-6 self-start rounded-2xl bg-white p-6 shadow-[0_1px_3px_rgb(0_0_0/0.15)] lg:col-start-2 xl:col-start-3 xl:row-start-1"
        >
          <h2 className="text-xl font-semibold text-text-primary">Filters</h2>
          <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-1">
            <FilterField label="Audience" id="announcement-audience-filter">
              <SelectInput
                id="announcement-audience-filter"
                value={audience}
                onChange={setAudience}
                options={audienceOptions}
                className="h-9 px-2.5"
                chevron={chevron}
              />
            </FilterField>
            <FilterField label="Date range" id="announcement-date-filter">
              <SelectInput
                id="announcement-date-filter"
                value={range}
                onChange={setRange}
                options={dateRanges.map(({ value, label }) => ({ value, label }))}
                leadingIcon={<Calendar03 />}
                className="h-9 px-2.5"
                chevron={chevron}
              />
            </FilterField>
          </div>
        </section>

        <div className="min-w-0 lg:col-start-2 xl:row-start-1 xl:ml-4">
          {list.isPending ? (
            <ul aria-label="Loading announcements" className="flex flex-col gap-4">
              {[0, 1, 2].map((key) => (
                <li key={key}>
                  <Skeleton className="h-44 rounded-2xl" />
                </li>
              ))}
            </ul>
          ) : visible.length > 0 ? (
            <ul className="flex flex-col gap-4">
              {visible.map((announcement) => (
                <li key={announcement.id}>
                  <AnnouncementCard
                    announcement={announcement}
                    names={names}
                    canPublish={announcement.authorId === me?.id}
                    canDelete={
                      announcement.status === "DRAFT"
                        ? announcement.authorId === me?.id
                        : me?.role === "SUPERADMIN"
                    }
                    onDone={(message, error) => setToast({ message, error })}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-2xl bg-white shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
              <EmptyState
                icon={Megaphone}
                tone="brand"
                title={
                  list.isError
                    ? "Couldn't load announcements"
                    : filtered
                      ? "No announcements match"
                      : "No announcements yet"
                }
                description={
                  list.isError
                    ? list.error.message
                    : filtered
                      ? "Try another status, audience or date range."
                      : emptyDescription
                }
              />
            </div>
          )}
        </div>
      </div>

      {toast && (
        <SuccessToast
          title={toast.error ? "Something went wrong" : "Announcements"}
          message={toast.message}
          tone={toast.error ? "error" : "success"}
          onDismiss={dismissToast}
        />
      )}
    </main>
  );
}

function FilterField({
  label,
  id,
  children,
}: {
  label: string;
  id: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label
        htmlFor={id}
        className="py-0.5 text-sm font-medium text-text-primary"
      >
        {label}
      </label>
      {children}
    </div>
  );
}

function AnnouncementCard({
  announcement,
  names,
  canPublish,
  canDelete,
  onDone,
}: {
  announcement: Announcement;
  names: AudienceNames;
  canPublish: boolean;
  canDelete: boolean;
  onDone: (message: string, error?: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const [confirmDelete, setConfirmDelete] = React.useState(false);
  const isDraft = announcement.status === "DRAFT";
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: announcementQueries.all() });

  const publish = useMutation({
    mutationFn: () => publishAnnouncement(announcement.id),
    onSuccess: () => {
      void refresh();
      onDone("Announcement published.");
    },
    onError: (error) => onDone(error.message, true),
  });
  const remove = useMutation({
    mutationFn: () => deleteAnnouncement(announcement.id),
    onSuccess: () => {
      setConfirmDelete(false);
      void refresh();
      onDone("Announcement deleted.");
    },
    onError: (error) => {
      setConfirmDelete(false);
      onDone(error.message, true);
    },
  });
  const { firstName, lastName } = announcement.author;
  const showPublish = isDraft && canPublish;

  return (
    <article className="flex flex-col gap-4 rounded-2xl bg-white p-4 shadow-[0_1px_3px_rgb(0_0_0/0.15)]">
      <div className="flex flex-col gap-3 border-b border-border-default pb-4">
        <div className="flex items-center justify-between gap-3">
          <Badge
            variant="light"
            status={isDraft ? "warning" : "info"}
            size="lg"
          >
            {isDraft ? <File01 /> : <Marketing />}
            {isDraft ? "Draft" : "Published"}
          </Badge>
          {(showPublish || canDelete) && (
            <Menu.Root>
              <Menu.Trigger
                aria-label={`${announcement.title} actions`}
                className="flex size-8 items-center justify-center text-text-primary"
              >
                <MoreHorizontal className="size-6" />
              </Menu.Trigger>
              <Menu.Portal>
                <Menu.Positioner align="end" sideOffset={4} className="z-50">
                  <Menu.Popup className={actionsMenuPopupClass}>
                    {showPublish && (
                      <Menu.Item
                        disabled={publish.isPending}
                        onClick={() => publish.mutate()}
                        className={actionsMenuItemClass}
                      >
                        {publish.isPending ? "Publishing…" : "Publish now"}
                      </Menu.Item>
                    )}
                    {canDelete && (
                      <Menu.Item
                        onClick={() => setConfirmDelete(true)}
                        className={cn(actionsMenuItemClass, "text-text-error")}
                      >
                        Delete
                      </Menu.Item>
                    )}
                  </Menu.Popup>
                </Menu.Positioner>
              </Menu.Portal>
            </Menu.Root>
          )}
        </div>
        <div className="flex flex-col gap-2">
          <h2 className="text-lg/6 font-semibold text-text-primary">
            {announcement.title}
          </h2>
          <p className="text-[13px]/4.5 whitespace-pre-line text-text-primary">
            {announcement.description}
          </p>
        </div>
        {(announcement.links.length > 0 || announcement.attachments.length > 0) && (
          <ul className="flex flex-wrap gap-2">
            {announcement.links.map((link) => (
              <li key={link.id}>
                <a
                  href={link.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default bg-white px-2.5 py-1.5 text-xs font-medium text-text-info hover:bg-surface-subtle"
                >
                  <span className="truncate">{link.label || link.url}</span>
                </a>
              </li>
            ))}
            {announcement.attachments.map((file) => (
              <li key={file.id}>
                <a
                  href={apiFileHref(file.downloadUrl)}
                  download={file.fileName}
                  className="inline-flex max-w-full items-center gap-2 rounded-lg border border-border-default bg-white px-2.5 py-1.5 text-xs hover:bg-surface-subtle"
                >
                  <Attachment className="size-3.5 shrink-0 text-icon-muted" />
                  <span className="truncate font-medium text-text-primary">
                    {file.fileName}
                  </span>
                  <span className="shrink-0 text-text-muted">
                    {formatFileSize(file.sizeBytes)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>

      <dl className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <div className="flex items-center gap-2.5">
          <dt className="flex items-center gap-2 text-[13px]/4.5 text-text-secondary">
            <UserMultiple className="size-4" />
            Audience:
          </dt>
          <dd className="text-sm font-medium text-text-primary">
            {audienceLabel(announcement, names)}
          </dd>
        </div>
        <div className="flex items-center gap-2.5">
          <dt className="flex items-center gap-2 text-[13px]/4.5 text-text-secondary">
            <Calendar03 className="size-4" />
            {isDraft ? "Created:" : "Published:"}
          </dt>
          <dd className="text-sm font-medium text-text-primary">
            {publishedLabel(announcement.publishedAt ?? announcement.createdAt)}
            {` by ${firstName} ${lastName}`.trimEnd()}
          </dd>
        </div>
      </dl>

      <DeleteConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        itemName="announcement"
        isPending={remove.isPending}
        onConfirm={() => remove.mutate()}
      />
    </article>
  );
}
