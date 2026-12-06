"use client";

/*
 * The profile pages students, instructors and mentors share: the overview, editing
 * the profile, notification settings, and help. Each route renders one of
 * these inside a ProfileSettingsProvider, which says whose pages they are.
 * Everything else about the person comes from `GET /me` and is saved with
 * `PATCH /me`.
 */

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Accordion } from "@base-ui/react/accordion";
import {
  Bell,
  BookOpen,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Info,
  LogOut,
  Mail,
  Phone,
  SquarePen,
  UserRound,
  Users,
} from "lucide-react";

import { LoadErrorPanel } from "@/components/control-tower/ControlTowerParts";
import { SettingsSwitch } from "@/components/settings/SettingsControls";
import { ProfilePhoto } from "@/components/student-settings/ChangePhotoDialog";
import {
  LogOutDialog,
  ProfileColumn,
  ProfileSubpageHeader,
  SectionCard,
  useProfileSettings,
} from "@/components/student-settings/ProfileParts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { FormField } from "@/components/ui/field";
import { LockedField } from "@/components/ui/locked-field";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { SuccessToast } from "@/components/ui/toast";
import { ApiError } from "@/lib/api";
import { instructorQueries, type InstructorTrack } from "@/lib/instructor";
import { myMenteesQuery } from "@/lib/mentors";
import {
  currentMembership,
  displayNameOf,
  fullNameOf,
  isValidPhoneNumber,
  profileQueries,
  updateMyProfile,
  type MyProfile,
  type ProfileRole,
} from "@/lib/profile";
import { CardSelect } from "@/components/student-profile/shared";
import {
  addMonths,
  currentMonth,
  engagementQueries,
  engagementRate,
  formatRate,
  monthLabel,
  monthParam,
} from "@/lib/engagement";
import {
  eventsFor,
  notificationSettingsQueries,
  type NotificationRecipient,
  type NotificationSettingsRecord,
} from "@/lib/notification-settings";
import { sessionQuery } from "@/lib/session-query";
import { cn } from "@/lib/utils";
import { usePushNotifications } from "@/lib/use-push-notifications";

/* ------------------------------------------------------------- teaching */

/* The tracks and cohorts an instructor teaches, each named once. */
function teachingOf(assignments: InstructorTrack[]) {
  const unique = (names: (string | undefined)[]) =>
    [...new Set(names.filter((name): name is string => Boolean(name)))];
  return {
    tracks: unique(assignments.map((a) => a.track?.name)),
    cohorts: unique(assignments.map((a) => a.cohort?.name)),
  };
}

/* "Frontend · Cohort 2026", or a count once there's more than one. */
function teachingSummary(assignments: InstructorTrack[]) {
  const { tracks, cohorts } = teachingOf(assignments);
  if (tracks.length === 0) return "Not assigned yet";
  if (tracks.length === 1 && cohorts.length <= 1) {
    return [tracks[0], cohorts[0]].filter(Boolean).join(" · ");
  }
  const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? "" : "s"}`;
  const across = cohorts.length ? ` across ${plural(cohorts.length, "cohort")}` : "";
  return `${plural(tracks.length, "track")}${across}`;
}

/* -------------------------------------------------------------- overview */

const overviewDescriptions: Record<ProfileRole, string> = {
  student: "Your account, mentor group and engagement",
  instructor: "Your account and the tracks you teach",
  mentor: "Your account, bio and the students you mentor",
};

/* What Edit profile changes; students also add a location and description, mentors a bio. */
const editDescriptions: Record<ProfileRole, string> = {
  student: "Update your photo, display name, phone number, location and description",
  instructor: "Update your display name and phone number",
  mentor: "Update your display name, phone number and bio",
};

export function ProfileOverviewScreen() {
  const { role, paths } = useProfileSettings();
  const profile = useQuery(profileQueries.me());
  const [logOutOpen, setLogOutOpen] = React.useState(false);

  const links = [
    {
      href: paths.edit,
      icon: SquarePen,
      title: "Edit profile",
      description: editDescriptions[role],
    },
    {
      href: paths.notifications,
      icon: Bell,
      title: "Notification settings",
      description: "Turn notifications on or off for this device",
    },
    {
      href: paths.help,
      icon: CircleHelp,
      title: "Help and support",
      description: "Answers to common questions",
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold text-neutral-800">Profile</h1>
        <p className="mt-1 text-sm text-neutral-500">{overviewDescriptions[role]}</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          {profile.isPending ? (
            <ProfileSummarySkeleton />
          ) : profile.error || !profile.data ? (
            <LoadErrorPanel
              title="Couldn’t load your profile"
              onRetry={() => profile.refetch()}
            />
          ) : role === "student" ? (
            <StudentSummary profile={profile.data} />
          ) : role === "mentor" ? (
            <MentorSummary profile={profile.data} />
          ) : (
            <InstructorSummary profile={profile.data} />
          )}
          {role === "student" && <EngagementCard />}
          {role === "mentor" && profile.data && (
            <AboutCard description={profile.data.description} editHref={paths.edit} />
          )}
        </div>

        <div className="flex flex-col gap-4">
          <SectionCard className="overflow-hidden">
            <ul className="divide-y divide-neutral-200">
              {links.map(({ href, icon: Icon, title, description }) => (
                <li key={href}>
                  <Link
                    href={href}
                    className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-neutral-50 sm:px-5"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600">
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-neutral-800">
                        {title}
                      </span>
                      <span className="mt-0.5 block text-xs text-neutral-500">
                        {description}
                      </span>
                    </span>
                    <ChevronRight className="h-4 w-4 shrink-0 text-neutral-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </SectionCard>

          <Button
            variant="secondary"
            size="medium"
            className="w-full bg-white text-text-error"
            onClick={() => setLogOutOpen(true)}
          >
            <LogOut />
            Log out
          </Button>
        </div>
      </div>

      <LogOutDialog open={logOutOpen} onOpenChange={setLogOutOpen} />
      <React.Suspense>
        <UpdatedToast />
      </React.Suspense>
    </div>
  );
}

/* Confirms a save from the edit page, which comes back with `?updated=1`. */
function UpdatedToast() {
  const { paths } = useProfileSettings();
  const router = useRouter();
  const updated = useSearchParams().get("updated") === "1";
  const dismiss = React.useCallback(() => router.replace(paths.profile), [router, paths.profile]);

  if (!updated) return null;
  return (
    <SuccessToast
      tone="success"
      title="Profile updated"
      message="Your changes have been saved."
      onDismiss={dismiss}
    />
  );
}

/* The photo card and the detail rows, with what differs by role passed in. */
function SummaryCards({
  profile,
  tags,
  lastRow,
}: {
  profile: MyProfile;
  /* Under the name: the track badges and cohort. */
  tags: React.ReactNode;
  /* The last detail row: a student's mentor, or what an instructor teaches. */
  lastRow: { icon: React.ElementType; label: string; value: React.ReactNode };
}) {
  const [photoSaved, setPhotoSaved] = React.useState(false);

  return (
    <>
      <SectionCard className="flex items-center gap-4 p-4 sm:p-5">
        <ProfilePhoto profile={profile} onSaved={() => setPhotoSaved(true)} />
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold text-neutral-800">
            {displayNameOf(profile)}
          </p>
          {tags}
        </div>
      </SectionCard>

      <SectionCard className="flex flex-col gap-4 p-4 sm:p-5">
        <DetailRow icon={UserRound} label="Full name" value={fullNameOf(profile)} />
        <DetailRow icon={Mail} label="Email" value={profile.email} />
        <DetailRow icon={Phone} label="Phone" value={profile.phoneNumber || "Not added"} />
        <DetailRow {...lastRow} />
      </SectionCard>

      {photoSaved && (
        <SuccessToast
          tone="success"
          title="Photo updated"
          message="Your new profile photo has been saved."
          onDismiss={() => setPhotoSaved(false)}
        />
      )}
    </>
  );
}

function Tags({ tracks, cohorts }: { tracks: string[]; cohorts: string[] }) {
  if (tracks.length === 0 && cohorts.length === 0) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-2">
      {tracks.map((track) => (
        <Badge key={track} variant="light" status="info" size="sm">
          {track}
        </Badge>
      ))}
      {cohorts.length > 0 && (
        <span className="text-xs text-neutral-500">{cohorts.join(", ")}</span>
      )}
    </div>
  );
}

function StudentSummary({ profile }: { profile: MyProfile }) {
  const mentor = useQuery(profileQueries.mentor());
  const membership = currentMembership(profile);

  const mentorValue = mentor.isPending ? (
    <Skeleton className="mt-1 h-4 w-20" />
  ) : mentor.error ? (
    "Couldn’t load your mentor"
  ) : mentor.data ? (
    mentor.data.mentor.name
  ) : (
    "Not assigned yet"
  );

  return (
    <SummaryCards
      profile={profile}
      tags={
        <Tags
          tracks={membership?.track ? [membership.track.name] : []}
          cohorts={membership?.cohort ? [membership.cohort.name] : []}
        />
      }
      lastRow={{ icon: Users, label: "Mentor", value: mentorValue }}
    />
  );
}

/* An instructor's tracks come from their track assignments, not `/me`. */
function InstructorSummary({ profile }: { profile: MyProfile }) {
  const assignments = useQuery(instructorQueries.myTracks());
  const teaching = teachingOf(assignments.data ?? []);

  const teachingValue = assignments.isPending ? (
    <Skeleton className="mt-1 h-4 w-28" />
  ) : assignments.error ? (
    "Couldn’t load your tracks"
  ) : (
    teachingSummary(assignments.data)
  );

  return (
    <SummaryCards
      profile={profile}
      tags={<Tags tracks={teaching.tracks} cohorts={teaching.cohorts} />}
      lastRow={{ icon: BookOpen, label: "Teaching", value: teachingValue }}
    />
  );
}

/* A mentor's students come from their mentorships, not `/me`. */
function MentorSummary({ profile }: { profile: MyProfile }) {
  const mentees = useQuery(myMenteesQuery());
  const cohorts = [...new Set((mentees.data ?? []).map((m) => m.student.cohort.name))];
  const count = mentees.data?.length ?? 0;

  const menteesValue = mentees.isPending ? (
    <Skeleton className="mt-1 h-4 w-28" />
  ) : mentees.error ? (
    "Couldn’t load your students"
  ) : count === 0 ? (
    "No students assigned yet"
  ) : (
    `${count} ${count === 1 ? "student" : "students"}`
  );

  return (
    <SummaryCards
      profile={profile}
      tags={
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Badge variant="light" status="info" size="sm">
            Mentor
          </Badge>
          {cohorts.length > 0 && (
            <span className="text-xs text-neutral-500">{cohorts.join(", ")}</span>
          )}
        </div>
      }
      lastRow={{ icon: Users, label: "Mentoring", value: menteesValue }}
    />
  );
}

/* The user's bio, from `description` on `/me`, or a nudge to write one. */
function AboutCard({
  description,
  editHref,
}: {
  description: string | null;
  editHref: string;
}) {
  const bio = description?.trim();

  return (
    <SectionCard className="p-4 sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-medium text-neutral-800">About</p>
        <Link href={editHref} className="text-xs font-medium text-text-brand hover:underline">
          {bio ? "Edit" : "Add a bio"}
        </Link>
      </div>
      {bio ? (
        <p className="mt-2 text-sm whitespace-pre-line text-neutral-600">{bio}</p>
      ) : (
        <p className="mt-2 text-xs text-neutral-500">
          Tell your students a little about yourself: what you do, and how you can help them.
        </p>
      )}
    </SectionCard>
  );
}

function DetailRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ElementType;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-neutral-200 text-neutral-600">
        <Icon className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-neutral-500">{label}</p>
        <div className="truncate text-sm font-medium text-neutral-800">{value}</div>
      </div>
    </div>
  );
}

/*
 * PENDING-BACKEND: the API has no attendance endpoint for students yet, so
 * the card says so instead of showing a made-up percentage. When it lands,
 * show `attended / total` here with the progress bar from the design.
 */
/* How many months back the month picker reaches. */
const engagementMonthChoices = 6;

/* A month of the student's engagement, this month to start with: the live
   classes they attended and the assignments they handed in. */
function EngagementCard() {
  const months = React.useMemo(() => {
    const now = currentMonth();
    return Array.from({ length: engagementMonthChoices }, (_, index) => {
      const month = addMonths(now, -index);
      return {
        value: monthParam(month),
        label: monthLabel(month, "short"),
        longLabel: monthLabel(month, "long"),
      };
    });
  }, []);
  const [selected, setSelected] = React.useState(months[0].value);
  /* Each month loads on its own, so switching shows the skeleton until the
     chosen month arrives. */
  const engagement = useQuery(engagementQueries.me({ month: selected }));
  const summary = engagement.data?.summary;
  const rate = summary ? engagementRate(summary) : null;
  const isCurrent = selected === months[0].value;
  const month =
    months.find((option) => option.value === selected)?.longLabel ?? selected;
  const settled = summary ? summary.assignmentsSubmitted + summary.assignmentsMissed : 0;
  /* Classes always get a mention, so a month with none held so far doesn't
     read as if they'd been left out. */
  const breakdown = summary && (summary.totalSessions > 0 || settled > 0)
    ? [
        summary.totalSessions > 0
          ? `${summary.sessionsPresent} of ${summary.totalSessions} live ${
              summary.totalSessions === 1 ? "class" : "classes"
            } attended`
          : `No live classes held${isCurrent ? " yet" : ""}`,
        settled > 0 &&
          `${summary.assignmentsSubmitted} of ${settled} ${
            settled === 1 ? "assignment" : "assignments"
          } submitted`,
      ].filter(Boolean)
    : [];

  return (
    <SectionCard className="p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-neutral-800">Engagement</p>
        <div className="flex items-center gap-3">
          <CardSelect
            label="Month"
            value={selected}
            options={months}
            onChange={setSelected}
          />
          {engagement.isPending ? (
            <Skeleton className="h-5 w-10" />
          ) : (
            <span
              className={cn(
                "min-w-10 text-right text-sm font-semibold",
                rate == null ? "text-neutral-400" : "text-neutral-800",
              )}
            >
              {rate == null ? "—" : formatRate(rate)}
            </span>
          )}
        </div>
      </div>
      {engagement.isPending ? (
        <div aria-busy="true" aria-label="Loading your engagement">
          <Skeleton className="mt-3 h-2 w-full rounded-full" />
          <Skeleton className="mt-2 h-4 w-3/4" />
        </div>
      ) : (
        <>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-neutral-100">
            {rate != null && (
              <div
                className="h-full rounded-full bg-brand-500"
                style={{ width: `${Math.round(rate)}%` }}
              />
            )}
          </div>
          <p className="mt-2 text-xs text-neutral-500">
            {engagement.isError
              ? "Couldn’t load your engagement."
              : breakdown.length === 0
                ? `No live classes or assignments in ${month}${isCurrent ? " yet" : ""}.`
                : `${breakdown.join(", and ")} in ${month}.`}
          </p>
        </>
      )}
    </SectionCard>
  );
}

function ProfileSummarySkeleton() {
  return (
    <>
      <SectionCard className="flex items-center gap-4 p-4 sm:p-5">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-4 w-48" />
        </div>
      </SectionCard>
      <SectionCard className="flex flex-col gap-4 p-4 sm:p-5">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center gap-3">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex flex-col gap-1.5">
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-4 w-40" />
            </div>
          </div>
        ))}
      </SectionCard>
    </>
  );
}

/* ---------------------------------------------------------- edit profile */

export function EditProfileScreen() {
  const { role } = useProfileSettings();
  const profile = useQuery(profileQueries.me());

  return (
    <ProfileColumn>
      <ProfileSubpageHeader title="Edit profile" description={editDescriptions[role]} />
      {profile.isPending ? (
        <EditProfileSkeleton />
      ) : profile.error || !profile.data ? (
        <LoadErrorPanel
          title="Couldn’t load your profile"
          onRetry={() => profile.refetch()}
        />
      ) : (
        <EditProfileForm profile={profile.data} />
      )}
    </ProfileColumn>
  );
}

/* The read-only track field: a student's one track, or an instructor's
   tracks. Mentors aren't tied to a track, so they have none. */
function useTrackField(profile: MyProfile) {
  const { role } = useProfileSettings();
  const assignments = useQuery({ ...instructorQueries.myTracks(), enabled: role === "instructor" });

  if (role === "mentor") return null;
  if (role === "student") {
    return {
      label: "Track",
      value: currentMembership(profile)?.track?.name ?? "Not enrolled",
      note: "Your track is set by your admin",
    };
  }
  const { tracks } = teachingOf(assignments.data ?? []);
  return {
    label: tracks.length > 1 ? "Tracks" : "Track",
    value: assignments.isPending ? "Loading…" : tracks.join(", ") || "Not assigned yet",
    note: "The tracks you teach are assigned by your admin",
  };
}

/* The API's limit on `description`. */
const bioMaxLength = 1000;

function EditProfileForm({ profile }: { profile: MyProfile }) {
  const { role, paths } = useProfileSettings();
  const router = useRouter();
  const queryClient = useQueryClient();
  const trackField = useTrackField(profile);
  /* Mentors call it a bio; students call it a description. Both are `description`. */
  const withBio = role === "mentor" || role === "student";
  const bioLabel = role === "student" ? "Description" : "Bio";
  const bioPlaceholder =
    role === "student"
      ? "A little about yourself and what you’re learning"
      : "What you do, and how you can help your students";
  const withLocation = role === "student";
  const bioId = React.useId();

  const initialName = profile.displayName?.trim() ?? "";
  const initialPhone = profile.phoneNumber ?? "";
  const initialLocation = profile.location?.trim() ?? "";
  const initialBio = profile.description?.trim() ?? "";
  const [name, setName] = React.useState(initialName);
  const [phone, setPhone] = React.useState(initialPhone);
  const [location, setLocation] = React.useState(initialLocation);
  const [bio, setBio] = React.useState(initialBio);
  const [submitted, setSubmitted] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);

  const trimmedName = name.trim();
  const trimmedPhone = phone.trim();
  const trimmedLocation = location.trim();
  const trimmedBio = bio.trim();
  const locationChanged = withLocation && trimmedLocation !== initialLocation;
  const bioChanged = withBio && trimmedBio !== initialBio;
  const nameError =
    submitted && !trimmedName && initialName ? "Enter a display name" : null;
  const phoneError =
    submitted && trimmedPhone && !isValidPhoneNumber(trimmedPhone)
      ? "Enter a valid phone number"
      : null;
  const isDirty =
    trimmedName !== initialName ||
    trimmedPhone !== initialPhone ||
    locationChanged ||
    bioChanged;

  const save = useMutation({
    mutationFn: updateMyProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(profileQueries.me().queryKey, updated);
      /* The sidebar and top bar read the name from the session. */
      queryClient.invalidateQueries({ queryKey: sessionQuery().queryKey });
      router.push(`${paths.profile}?updated=1`);
    },
    onError: (error) => {
      setSaveError(
        error instanceof ApiError && error.message
          ? error.message
          : "Check your internet connection and try again.",
      );
    },
  });

  const onSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (!trimmedName && initialName) return;
    if (trimmedPhone && !isValidPhoneNumber(trimmedPhone)) return;
    if (!isDirty) {
      router.push(paths.profile);
      return;
    }
    save.mutate({
      ...(trimmedName !== initialName && { displayName: trimmedName }),
      ...(trimmedPhone !== initialPhone && { phoneNumber: trimmedPhone }),
      ...(locationChanged && { location: trimmedLocation }),
      /* An emptied bio is sent as "", which the API takes as clearing it. */
      ...(bioChanged && { description: trimmedBio }),
    });
  };

  return (
    <>
      <SectionCard className="p-4 sm:p-6">
        {/* Outside the form: the dialog's own submit would bubble into it through the portal. */}
        <ProfilePhoto profile={profile} className="mb-5" />
        <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
          <LockedWithNote
            label="Full name"
            value={fullNameOf(profile)}
            note="Contact your admin to change your full name"
          />

          <FormField
            label="Display name"
            invalid={!!nameError}
            error={nameError}
            inputProps={{
              size: "medium",
              leadingIcon: null,
              value: name,
              maxLength: 100,
              placeholder: "What should people call you?",
              autoComplete: "nickname",
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                setName(event.target.value),
            }}
          />

          <FormField
            label="Phone number"
            invalid={!!phoneError}
            error={phoneError}
            inputProps={{
              size: "medium",
              leadingIcon: null,
              value: phone,
              inputMode: "tel",
              autoComplete: "tel",
              placeholder: "+234 801 234 5678",
              onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                setPhone(event.target.value),
            }}
          />

          {withLocation && (
            <FormField
              label="Location"
              inputProps={{
                size: "medium",
                leadingIcon: null,
                value: location,
                maxLength: 100,
                placeholder: "Lagos, Nigeria",
                autoComplete: "address-level2",
                onChange: (event: React.ChangeEvent<HTMLInputElement>) =>
                  setLocation(event.target.value),
              }}
            />
          )}

          {withBio && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor={bioId} className="text-sm font-medium text-neutral-800">
                {bioLabel}
              </label>
              <Textarea
                id={bioId}
                value={bio}
                maxLength={bioMaxLength}
                onChange={(event) => setBio(event.target.value)}
                placeholder={bioPlaceholder}
                className="min-h-28"
              />
              <p className="flex justify-between gap-3 text-xs text-neutral-400">
                <span>Shown on your profile</span>
                <span>
                  {bio.length}/{bioMaxLength}
                </span>
              </p>
            </div>
          )}

          <LockedWithNote
            label="Email"
            value={profile.email}
            note="Contact your admin to change your email"
          />
          {trackField && <LockedWithNote {...trackField} />}

          <div className="flex justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="secondary"
              size="medium"
              className="text-neutral-800"
              onClick={() => router.push(paths.profile)}
            >
              Cancel
            </Button>
            <Button type="submit" size="medium" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>
      </SectionCard>

      {saveError && (
        <SuccessToast
          tone="error"
          title="Couldn’t save your changes"
          message={saveError}
          onDismiss={() => setSaveError(null)}
        />
      )}
    </>
  );
}

function LockedWithNote({
  label,
  value,
  note,
}: {
  label: string;
  value: string;
  note: string;
}) {
  return (
    <div>
      <LockedField label={label} value={value} />
      <p className="mt-1.5 flex items-center gap-1.5 text-xs text-neutral-400">
        <Info className="h-3.5 w-3.5 shrink-0" />
        {note}
      </p>
    </div>
  );
}

function EditProfileSkeleton() {
  return (
    <SectionCard className="flex flex-col gap-5 p-4 sm:p-6">
      <Skeleton className="size-14 rounded-full" />
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex flex-col gap-1.5">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-11 w-full" />
        </div>
      ))}
    </SectionCard>
  );
}

/* ------------------------------------------------- notification settings */

/*
 * Push notifications on this device, on or off. That's the only notification
 * setting the API has (`/push-subscriptions/subscribe` and `/unsubscribe`);
 * there's no way to choose by type. Notifications still collect on the
 * Notifications page either way.
 */
export function NotificationSettingsScreen() {
  const push = usePushNotifications();
  const labelId = React.useId();
  const isOn = push.state === "on";
  const canChange = push.state === "on" || push.state === "off";

  const status =
    push.state === undefined
      ? null
      : push.state === "unsupported"
        ? "This browser can’t show notifications. Try a different browser, or add Rise Classroom to your home screen on a phone."
        : push.state === "blocked"
          ? "Notifications are blocked for Rise Classroom in this browser. Allow them in your browser’s site settings, then come back here."
          : null;

  return (
    <ProfileColumn>
      <ProfileSubpageHeader
        title="Notification settings"
        description="Turn notifications on or off for this device"
      />
      <SectionCard className="px-4 py-4 sm:px-5">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p id={labelId} className="text-sm font-medium text-neutral-800">
              Push notifications
            </p>
            <p className="mt-0.5 text-xs text-neutral-500">
              Get alerts on this device, even when Rise Classroom is closed
            </p>
          </div>
          {push.state === undefined ? (
            <Skeleton className="h-4 w-7 rounded-full" />
          ) : (
            <SettingsSwitch
              aria-labelledby={labelId}
              checked={isOn}
              disabled={!canChange || push.isChanging}
              onCheckedChange={(checked) => (checked ? push.turnOn() : push.turnOff())}
            />
          )}
        </div>

        {status && (
          <p className="mt-3 flex items-start gap-1.5 text-xs text-neutral-500">
            <Info className="mt-px h-3.5 w-3.5 shrink-0" />
            {status}
          </p>
        )}
        {push.failed && (
          <p role="alert" className="mt-3 text-xs text-text-error">
            That didn’t work. Please try again.
          </p>
        )}
      </SectionCard>

      <p className="text-xs text-neutral-500">
        This only affects this device. Everything still shows on your Notifications
        page, and other devices you use keep their own setting.
      </p>

      <AcademyNotificationsCard />
    </ProfileColumn>
  );
}

const recipientFor: Record<ProfileRole, NotificationRecipient> = {
  student: "students",
  instructor: "instructors",
  mentor: "mentors",
};

/* What the academy has chosen to notify this role about, and on which
   channels. Read-only: only a superadmin can change it. */
function AcademyNotificationsCard() {
  const { role } = useProfileSettings();
  const settings = useQuery(notificationSettingsQueries.academy());

  return (
    <SectionCard className="px-4 py-4 sm:px-5">
      <p className="text-sm font-medium text-neutral-800">
        What your academy sends you
      </p>
      <p className="mt-0.5 text-xs text-neutral-500">
        Your admin chooses these for everyone in your academy
      </p>

      {settings.isPending ? (
        <div className="mt-4 flex flex-col gap-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-4 w-48" />
        </div>
      ) : settings.isError ? (
        <p role="alert" className="mt-4 text-xs text-text-error">
          Couldn’t load your academy’s notification settings.
        </p>
      ) : (
        <AcademyNotificationsDetails
          record={settings.data}
          recipient={recipientFor[role]}
        />
      )}
    </SectionCard>
  );
}

function AcademyNotificationsDetails({
  record,
  recipient,
}: {
  record: NotificationSettingsRecord;
  recipient: NotificationRecipient;
}) {
  const events = eventsFor(record, recipient);
  const channels = [
    {
      label: "In the app",
      status: record.channels.inApp ? "On" : "Off",
      tone: record.channels.inApp ? "text-text-success" : "text-neutral-500",
    },
    {
      label: "Email",
      status: record.channels.email ? "On" : "Off",
      tone: record.channels.email ? "text-text-success" : "text-neutral-500",
    },
  ];

  return (
    <div className="mt-4 flex flex-col gap-4">
      <ul className="flex flex-col divide-y divide-neutral-200 rounded-lg border border-neutral-200">
        {channels.map((channel) => (
          <li
            key={channel.label}
            className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
          >
            <span className="text-neutral-800">{channel.label}</span>
            <span className={cn("text-xs font-medium", channel.tone)}>
              {channel.status}
            </span>
          </li>
        ))}
      </ul>

      <div>
        <p className="text-xs font-medium text-neutral-800">You’re notified about</p>
        {events.length === 0 ? (
          <p className="mt-1 text-xs text-neutral-500">
            Nothing right now. Your academy hasn’t turned on any notifications for you.
          </p>
        ) : (
          <ul className="mt-2 flex flex-col gap-2">
            {events.map((event) => (
              <li key={event.key} className="flex flex-col">
                <span className="text-sm text-neutral-800">{event.label}</span>
                <span className="text-xs text-neutral-500">{event.description}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <p className="flex items-start gap-1.5 text-xs text-neutral-500">
        <Info className="mt-px h-3.5 w-3.5 shrink-0" />
        To change what you’re notified about, contact your admin.
      </p>
    </div>
  );
}

/* ------------------------------------------------------ help and support */

const faqs: Record<ProfileRole, { question: string; answer: string }[]> = {
  mentor: [
    {
      question: "How do I schedule a session with my students?",
      answer:
        "Go to Live Sessions and click to schedule one. Choose One-on-one mentorship for a single student, or Mentorship group for all your students in a cohort. You can also schedule from the Calendar.",
    },
    {
      question: "Where can I see the students I mentor?",
      answer:
        "Open My students from the sidebar. It lists everyone your admin has assigned to you, with their cohort.",
    },
    {
      question: "Can I add events and tasks for my students?",
      answer:
        "Yes. Open the Calendar and create an event or a task. They're kept in your students' cohort, and you can invite your students as guests.",
    },
    {
      question: "How are students assigned to me?",
      answer:
        "Your admin assigns students to you. If someone is missing from My students, contact your admin.",
    },
    {
      question: "Who sees my bio?",
      answer:
        "Your bio is shown on your profile. Keep it short: what you do, and how you can help your students.",
    },
    {
      question: "How do I change my email?",
      answer:
        "Your email is managed by your admin. Contact them and they'll update it for you.",
    },
  ],
  student: [
    {
      question: "How do I join a live class?",
      answer:
        "Open your Dashboard and look at Upcoming Event. When your class is about to start, click Join to open the class link. If your instructor has added a recording, you'll find it on the module page.",
    },
    {
      question: "Where can I find my lessons and recordings?",
      answer:
        "Go to My learning and open a module. Each lesson has its notes, resources and any recordings your instructor has added.",
    },
    {
      question: "What happens after I submit an assignment?",
      answer:
        "Your instructor reviews it and leaves feedback. You'll get a notification when it's reviewed, and you can read the feedback on the assignment page.",
    },
    {
      question: "Can I submit after the deadline?",
      answer:
        "That depends on your track's rules. If late submissions are allowed, the assignment stays open and is marked late. If not, reach out to your instructor or mentor.",
    },
    {
      question: "How is my attendance recorded?",
      answer:
        "You're marked present when you join a live class through Rise Classroom. Joining late or leaving early may count as a partial attendance.",
    },
    {
      question: "How do I change my email or track?",
      answer:
        "Your email and track are managed by your admin. Contact them and they'll update it for you.",
    },
  ],
  instructor: [
    {
      question: "How do I get my curriculum ready for students?",
      answer:
        "Open Curriculum and choose your curriculum. Add modules and their lessons, publish each module when it's ready, then publish the curriculum from its Settings tab. Finally, unlock the module from Student access on its page.",
    },
    {
      question: "Why can't my students see a module?",
      answer:
        "Students only see a module when three things are true: the module is published, the curriculum is published, and the module is unlocked. Check each one on the module's page and the curriculum's Settings tab.",
    },
    {
      question: "Can I release lessons one at a time?",
      answer:
        "Yes. Once a module is unlocked, lock or unlock each lesson from its own button on the module page. Lessons you add later start locked.",
    },
    {
      question: "Where do I review submissions?",
      answer:
        "Open the curriculum's Assignments tab and select an assignment to see its submissions, then review or grade each one.",
    },
    {
      question: "How do I schedule a live class?",
      answer:
        "Go to Live Sessions to schedule a class for your students. When it's time, join it from the same page.",
    },
    {
      question: "How do I change my email or the tracks I teach?",
      answer:
        "Your email and track assignments are managed by your admin. Contact them and they'll update it for you.",
    },
  ],
};

export function HelpScreen() {
  const { role } = useProfileSettings();

  return (
    <ProfileColumn>
      <ProfileSubpageHeader
        title="Help and support"
        description="Answers to common questions"
      />
      <Accordion.Root className="flex flex-col gap-3">
        {faqs[role].map((faq) => (
          <Accordion.Item
            key={faq.question}
            className="rounded-xl border border-neutral-200 bg-white"
          >
            <Accordion.Header>
              <Accordion.Trigger className="group flex w-full items-center justify-between gap-3 px-4 py-4 text-left text-sm font-medium text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:px-5">
                {faq.question}
                <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-data-[panel-open]:rotate-180" />
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Panel className="h-[var(--accordion-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-[ending-style]:h-0 data-[starting-style]:h-0">
              <p className="px-4 pb-4 text-sm text-neutral-500 sm:px-5">{faq.answer}</p>
            </Accordion.Panel>
          </Accordion.Item>
        ))}
      </Accordion.Root>
    </ProfileColumn>
  );
}
