import { GeneralSettings } from "@/components/settings/GeneralSettings";
import { platformGeneralSettingGroups } from "@/lib/platform-settings";

export default function PlatformGeneralSettingsPage() {
  return <GeneralSettings groups={platformGeneralSettingGroups} />;
}
