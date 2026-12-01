"use client";

import * as React from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useSettings } from "@/components/settings/SettingsContext";
import { SettingsSwitch } from "@/components/settings/SettingsControls";
import {
  SettingsPageTitle,
  SettingsRow,
  SettingsSection,
  settingsSelectClass,
} from "@/components/settings/SettingsSection";
import { Badge } from "@/components/ui/badge";
import { MultiSelectInput } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  applyNotificationPatch,
  fromApiRecipients,
  notificationChannels,
  notificationEvents,
  notificationRecipientDefaults,
  notificationRecipientLabels,
  notificationSettingsQueries,
  toApiRecipients,
  updateNotificationSettings,
  type NotificationRecipient,
  type NotificationSettingsPatch,
  type NotificationSettingsRecord,
  type NotificationToggle,
} from "@/lib/notification-settings";
import { cn } from "@/lib/utils";

/* Saves each change as it's made, showing it straight away and undoing it if the save fails. */
function useSaveNotificationSettings() {
  const queryClient = useQueryClient();
  const { setToast } = useSettings();
  const { queryKey } = notificationSettingsQueries.admin();

  return useMutation({
    mutationFn: updateNotificationSettings,
    onMutate: async (patch: NotificationSettingsPatch) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<NotificationSettingsRecord>(queryKey);
      if (previous) {
        queryClient.setQueryData(queryKey, applyNotificationPatch(previous, patch));
      }
      return { previous };
    },
    onError: (_error, _patch, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSuccess: (record) => {
      queryClient.setQueryData(queryKey, record);
      setToast({
        title: "Notification settings saved",
        message: "Your changes apply across the academy.",
      });
    },
  });
}

export function NotificationSettings(): React.JSX.Element {
  const settings = useQuery(notificationSettingsQueries.admin());
  const save = useSaveNotificationSettings();
  const record = settings.data;

  return (
    <>
      <SettingsPageTitle>Notifications</SettingsPageTitle>
      {save.isError && (
        <p role="alert" className="mt-3 font-work text-sm text-text-error">
          Couldn&apos;t save that change. Please try again.
        </p>
      )}
      {settings.isError ? (
        <p className="mt-3 font-work text-sm text-text-secondary">
          Couldn&apos;t load notification settings. Please refresh the page.
        </p>
      ) : !record ? (
        <NotificationSettingsSkeleton />
      ) : (
        <>
          <ToggleSection
            title="Notification channels"
            description="Choose the channels to use for academy notifications"
            items={notificationChannels}
            isChecked={(key) => record.channels[key as "inApp" | "email"]}
            isDisabled={(key) =>
              !record.channelAvailability[key as "inApp" | "email"]
            }
            onChange={(key, checked) =>
              save.mutate({ channels: { [key]: checked } })
            }
            renderExtra={(item) =>
              !record.channelAvailability[item.key as "inApp" | "email"] && (
                <Badge variant="light">Coming soon</Badge>
              )
            }
          />
          <ToggleSection
            title="Notification events"
            description="Select the events that should trigger notifications and who should receive them."
            items={notificationEvents}
            isChecked={(key) => record.events[key]?.enabled ?? false}
            onChange={(key, checked) =>
              save.mutate({ events: { [key]: { enabled: checked } } })
            }
            renderExtra={(event) => (
              <EventRecipients
                eventLabel={event.label}
                value={fromApiRecipients(record.events[event.key]?.recipients ?? [])}
                onChange={(value) =>
                  save.mutate({
                    events: { [event.key]: { recipients: toApiRecipients(value) } },
                  })
                }
                disabled={!record.events[event.key]?.enabled}
              />
            )}
          />
          <ToggleSection
            title="Recipient default"
            description="Set the default recipients for academy notifications"
            items={notificationRecipientDefaults}
            isChecked={(key) => record.recipientDefaults[key as NotificationRecipient]}
            onChange={(key, checked) =>
              save.mutate({ recipientDefaults: { [key]: checked } })
            }
          />
        </>
      )}
    </>
  );
}

function ToggleSection({
  title,
  description,
  items,
  isChecked,
  isDisabled,
  onChange,
  renderExtra,
}: {
  title: string;
  description: string;
  items: NotificationToggle[];
  isChecked: (key: string) => boolean;
  isDisabled?: (key: string) => boolean;
  onChange: (key: string, checked: boolean) => void;
  /* Sits before an item's switch. */
  renderExtra?: (item: NotificationToggle) => React.ReactNode;
}) {
  return (
    <SettingsSection title={title} description={description}>
      {items.map((item) => {
        const labelId = `notification-${item.key}`;
        return (
          <SettingsRow
            key={item.key}
            label={item.label}
            description={item.description}
            labelId={labelId}
          >
            {renderExtra?.(item)}
            <SettingsSwitch
              aria-labelledby={labelId}
              checked={isChecked(item.key)}
              disabled={isDisabled?.(item.key)}
              onCheckedChange={(checked) => onChange(item.key, checked)}
            />
          </SettingsRow>
        );
      })}
    </SettingsSection>
  );
}

function EventRecipients({
  eventLabel,
  value,
  onChange,
  disabled,
}: {
  eventLabel: string;
  value: NotificationRecipient[];
  onChange: (value: NotificationRecipient[]) => void;
  disabled: boolean;
}) {
  return (
    <MultiSelectInput
      aria-label={`Who receives "${eventLabel}"`}
      value={value}
      /* No "all" option is offered, so this is always a list. */
      onChange={(next) => onChange(next === "all" ? [] : next)}
      options={notificationRecipientLabels}
      placeholder="No one"
      disabled={disabled}
      className={cn(settingsSelectClass, "w-50 max-sm:flex-1")}
    />
  );
}

function NotificationSettingsSkeleton() {
  return (
    <div className="mt-6 flex flex-col gap-6">
      {[2, 6, 4].map((rows, index) => (
        <div key={index} className="flex flex-col gap-4 rounded-xl bg-surface-default p-6">
          <Skeleton className="h-5 w-48" />
          {Array.from({ length: rows }, (_, row) => (
            <Skeleton key={row} className="h-10 w-full" />
          ))}
        </div>
      ))}
    </div>
  );
}
