import { describe, expect, it } from "vitest";

import {
  platformGeneralSettingGroups,
  platformSettingsSearchEntries,
} from "@/lib/platform-settings";
import { searchSettings } from "@/lib/settings";

describe("platformGeneralSettingGroups", () => {
  it("leaves out start of week", () => {
    const keys = platformGeneralSettingGroups.flatMap((group) =>
      group.settings.map((setting) => setting.key),
    );
    expect(keys).toEqual([
      "language",
      "timeZone",
      "dateFormat",
      "timeFormat",
      "sessionTimeout",
      "inactivityWarning",
    ]);
  });

  it("describes the time zone without classes or sessions", () => {
    const timeZone = platformGeneralSettingGroups
      .flatMap((group) => group.settings)
      .find((setting) => setting.key === "timeZone");
    expect(timeZone?.description).toBe(
      "Used for dates and times on applications, academies and feedback",
    );
  });
});

describe("platform settings search", () => {
  it("finds platform settings and links to the platform pages", () => {
    expect(searchSettings("support email", platformSettingsSearchEntries)).toEqual([
      {
        label: "Support email",
        section: "Platform Preferences",
        href: "/platform-admin/settings/platform-preferences",
      },
    ]);
  });

  it("doesn't find academy-only settings", () => {
    expect(searchSettings("check-in", platformSettingsSearchEntries)).toEqual([]);
  });
});
