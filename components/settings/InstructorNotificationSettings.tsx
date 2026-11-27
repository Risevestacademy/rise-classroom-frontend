"use client";

import * as React from "react";

import { SettingsSwitch } from "@/components/settings/SettingsControls";
import {
  SettingsPageTitle,
  SettingsRow,
  SettingsSection,
} from "@/components/settings/SettingsSection";
import {
  notificationChannels,
  notificationEvents,
  type NotificationToggle,
} from "@/lib/notification-settings";

const instructorEvents = notificationEvents.filter(
  (event) => event.key !== "mentorshipCheckIn",
);

function useToggles(items: NotificationToggle[]) {
  const [values, setValues] = React.useState(() =>
    Object.fromEntries(items.map((item) => [item.key, true])),
  );

  return {
    values,
    set: (key: string, checked: boolean) =>
      setValues((current) => ({ ...current, [key]: checked })),
  };
}

export function InstructorNotificationSettings(): React.JSX.Element {
  const channels = useToggles(notificationChannels);
  const events = useToggles(instructorEvents);

  return (
    <>
      <SettingsPageTitle>Notifications</SettingsPageTitle>
      <NotificationSection
        title="Notification channels"
        description="Choose the channels to use for academy notifications"
        items={notificationChannels}
        values={channels.values}
        onChange={channels.set}
      />
      <NotificationSection
        title="Notification events"
        description="Select the events that should trigger notifications."
        items={instructorEvents}
        values={events.values}
        onChange={events.set}
      />
    </>
  );
}

function NotificationSection({
  title,
  description,
  items,
  values,
  onChange,
}: {
  title: string;
  description: string;
  items: NotificationToggle[];
  values: Record<string, boolean>;
  onChange: (key: string, checked: boolean) => void;
}) {
  return (
    <SettingsSection title={title} description={description}>
      {items.map((item) => {
        const labelId = `instructor-notification-${item.key}`;
        return (
          <SettingsRow
            key={item.key}
            label={item.label}
            description={item.description}
            labelId={labelId}
          >
            <SettingsSwitch
              aria-labelledby={labelId}
              checked={values[item.key]}
              onCheckedChange={(checked) => onChange(item.key, checked)}
            />
          </SettingsRow>
        );
      })}
    </SettingsSection>
  );
}
