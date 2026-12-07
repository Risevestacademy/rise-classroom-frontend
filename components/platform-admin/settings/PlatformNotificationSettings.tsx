"use client";

import * as React from "react";

import { SettingsSwitch } from "@/components/settings/SettingsControls";
import {
  SettingsPageTitle,
  SettingsRow,
  SettingsSection,
  settingsSelectClass,
} from "@/components/settings/SettingsSection";
import { MultiSelectInput } from "@/components/ui/select";
import {
  defaultPlatformNotificationSettings,
  platformNotificationChannelLabels,
  platformNotificationChannels,
  platformNotificationGroups,
  type PlatformNotificationChannel,
  type PlatformNotificationEvent,
} from "@/lib/platform-settings";
import { cn } from "@/lib/utils";

export function PlatformNotificationSettings(): React.JSX.Element {
  /* No backend yet. */
  const [settings, setSettings] = React.useState(
    defaultPlatformNotificationSettings,
  );

  const setChannel = (key: PlatformNotificationChannel, checked: boolean) =>
    setSettings((current) => ({
      ...current,
      channels: { ...current.channels, [key]: checked },
    }));

  const setEvent = (key: string, patch: Partial<PlatformNotificationEvent>) =>
    setSettings((current) => ({
      ...current,
      events: {
        ...current.events,
        [key]: { ...current.events[key], ...patch },
      },
    }));

  return (
    <>
      <SettingsPageTitle>Notifications</SettingsPageTitle>

      <SettingsSection
        title="General"
        description="Control your overall notification experience and how you receive updates."
      >
        {platformNotificationChannels.map((channel) => {
          const labelId = `platform-notification-${channel.key}`;
          return (
            <SettingsRow
              key={channel.key}
              label={channel.label}
              description={channel.description}
              labelId={labelId}
            >
              <SettingsSwitch
                aria-labelledby={labelId}
                checked={settings.channels[channel.key]}
                onCheckedChange={(checked) => setChannel(channel.key, checked)}
              />
            </SettingsRow>
          );
        })}
      </SettingsSection>

      {platformNotificationGroups.map((group) => (
        <SettingsSection
          key={group.title}
          title={group.title}
          description={group.description}
          className="gap-4"
        >
          {group.events.map((event) => {
            const labelId = `platform-notification-${event.key}`;
            const value = settings.events[event.key];
            return (
              <SettingsRow key={event.key} label={event.label} labelId={labelId}>
                <MultiSelectInput
                  aria-label={`Where "${event.label}" is sent`}
                  value={value.channels}
                  /* No "all" option is offered, so this is always a list. */
                  onChange={(next) =>
                    setEvent(event.key, {
                      channels: next === "all" ? [] : next,
                    })
                  }
                  options={platformNotificationChannelLabels}
                  placeholder="Nowhere"
                  disabled={!value.enabled}
                  className={cn(settingsSelectClass, "w-40 max-sm:flex-1")}
                />
                <SettingsSwitch
                  aria-labelledby={labelId}
                  checked={value.enabled}
                  onCheckedChange={(enabled) =>
                    setEvent(event.key, { enabled })
                  }
                />
              </SettingsRow>
            );
          })}
        </SettingsSection>
      ))}
    </>
  );
}
