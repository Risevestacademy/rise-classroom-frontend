"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import {
  AvatarChoices,
  ProfileEditDialog,
  ProfileHeaderCard,
  ProfileInfoCard,
} from "@/components/profile/ProfileParts";
import { useSettings } from "@/components/settings/SettingsContext";
import { SettingsPageTitle } from "@/components/settings/SettingsSection";
import { AcademyLogo } from "@/components/SidebarOrganization";
import { Input } from "@/components/ui/input";
import { LockedField } from "@/components/ui/locked-field";
import { Skeleton } from "@/components/ui/skeleton";
import { apiErrorDetails } from "@/lib/api";
import type { SessionResponse } from "@/lib/auth";
import {
  organizationQueries,
  uploadOrganizationLogo,
  type OrganizationProfile,
} from "@/lib/organization";
import { sessionQuery } from "@/lib/session-query";

/*
 * PENDING-BACKEND: a superadmin can only change the logo. The name is set by a
 * platform admin, and there's no website or application dates yet, so those
 * show "—" and the Website field stays off.
 */
export function AcademyProfile() {
  const { data: academy, isPending, isError } = useQuery(organizationQueries.mine());
  const [editing, setEditing] = React.useState(false);

  return (
    <>
      <SettingsPageTitle>Academy profile</SettingsPageTitle>

      {isError ? (
        <p className="mt-6 font-work text-sm text-text-error">
          We couldn&apos;t load your academy. Refresh to try again.
        </p>
      ) : isPending ? (
        <Skeleton className="mt-6 h-28 max-w-[609px] rounded-2xl" />
      ) : (
        <ProfileHeaderCard
          avatar={<Logo academy={academy} />}
          name={academy.name}
          editLabel="Edit academy profile"
          onEdit={() => setEditing(true)}
        />
      )}

      <ProfileInfoCard
        title="Academy information"
        rows={[
          { label: "Date applied" },
          { label: "Date approved" },
          { label: "Last active" },
        ]}
      />

      {/* Remounts on open so the form starts from the saved logo. */}
      {editing && academy && (
        <EditAcademyDialog academy={academy} onClose={() => setEditing(false)} />
      )}
    </>
  );
}

function Logo({
  academy,
  src,
}: {
  academy: OrganizationProfile;
  src?: string | null;
}) {
  return (
    <AcademyLogo
      name={academy.name}
      logo={src === undefined ? academy.logo : src}
      colorKey={academy.id}
      size={80}
    />
  );
}

function EditAcademyDialog({
  academy,
  onClose,
}: {
  academy: OrganizationProfile;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const { setToast } = useSettings();
  const [upload, setUpload] = React.useState<{ file: File; url: string } | null>(
    null,
  );
  const [selected, setSelected] = React.useState("current");
  const [imageError, setImageError] = React.useState<string | null>(null);

  React.useEffect(() => {
    return () => {
      if (upload) URL.revokeObjectURL(upload.url);
    };
  }, [upload]);

  const save = useMutation({
    mutationFn: () => uploadOrganizationLogo(upload!.file),
    onSuccess: (updated) => {
      queryClient.setQueryData(organizationQueries.mine().queryKey, updated);
      // The session may be cached by the backend, so update it here too.
      queryClient.setQueryData<SessionResponse>(sessionQuery().queryKey, (session) =>
        session && {
          ...session,
          user: { ...session.user, organizationLogo: updated.logo },
        },
      );
      setToast({
        title: "Academy profile updated",
        message: "Your academy's new logo is saved.",
      });
      onClose();
    },
  });

  const choices = [
    { key: "current", label: "Current logo", node: <Logo academy={academy} /> },
    ...(upload
      ? [
          {
            key: "upload",
            label: "Uploaded logo",
            node: <Logo academy={academy} src={upload.url} />,
          },
        ]
      : []),
  ];

  return (
    <ProfileEditDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Edit academy profile"
      canSubmit={selected === "upload" && Boolean(upload)}
      isPending={save.isPending}
      error={
        imageError ?? (save.isError ? apiErrorDetails(save.error).message : null)
      }
      onSubmit={() => save.mutate()}
    >
      <LockedField label="Academy name" value={academy.name} />
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="academy-website"
          className="text-sm font-medium text-neutral-800"
        >
          Website
        </label>
        <Input
          id="academy-website"
          type="website"
          size="medium"
          placeholder="youracademy.com"
          disabled
        />
      </div>
      <AvatarChoices
        choices={choices}
        selected={selected}
        onSelect={setSelected}
        onError={setImageError}
        onUpload={(file) => {
          setUpload({ file, url: URL.createObjectURL(file) });
          setSelected("upload");
        }}
      />
    </ProfileEditDialog>
  );
}
