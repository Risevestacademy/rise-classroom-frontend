"use client";

import * as React from "react";

import { SettingsSwitch } from "@/components/settings/SettingsControls";
import {
  SettingsPageTitle,
  SettingsRow,
  SettingsSection,
} from "@/components/settings/SettingsSection";
import {
  defaultPlatformInformation,
  platformInformationFields,
  type PlatformInformation,
} from "@/lib/platform-settings";

export function PlatformPreferences(): React.JSX.Element {
  /* No backend yet. */
  const [allowApplications, setAllowApplications] = React.useState(true);
  const [maintenanceMode, setMaintenanceMode] = React.useState(false);
  const [information, setInformation] = React.useState(
    defaultPlatformInformation,
  );

  const setField = (key: keyof PlatformInformation, value: string) =>
    setInformation((current) => ({ ...current, [key]: value }));

  return (
    <>
      <SettingsPageTitle>Platform preferences</SettingsPageTitle>

      <SettingsSection
        title="Platform access"
        description="Control who can join the platform and when it's available."
      >
        <SettingsRow
          label="Allow new applications"
          description="Let academies submit applications to join the platform"
          labelId="allow-applications-label"
        >
          <SettingsSwitch
            aria-labelledby="allow-applications-label"
            checked={allowApplications}
            onCheckedChange={setAllowApplications}
          />
        </SettingsRow>
        <SettingsRow
          label="Platform availability"
          description="Make the platform temporarily unavailable during maintenance"
          labelId="maintenance-mode-label"
        >
          <SettingsSwitch
            aria-labelledby="maintenance-mode-label"
            checked={maintenanceMode}
            onCheckedChange={setMaintenanceMode}
          />
        </SettingsRow>
      </SettingsSection>

      <SettingsSection
        title="Platform information"
        description="Manage key information about Rise Classroom displayed to users."
        className="gap-4"
      >
        {platformInformationFields.map((field) => {
          const id = `platform-information-${field.key}`;
          return (
            <div key={field.key}>
              <label
                htmlFor={id}
                className="block font-work text-xs text-text-primary"
              >
                {field.label}
              </label>
              <input
                id={id}
                type={field.type}
                value={information[field.key]}
                onChange={(event) => setField(field.key, event.target.value)}
                className="mt-1.5 h-9 w-full rounded-lg border border-transparent bg-surface-subtle px-2.5 font-work text-sm text-text-primary outline-none hover:bg-neutral-200 focus:border-border-focus sm:w-70"
              />
            </div>
          );
        })}
      </SettingsSection>
    </>
  );
}
