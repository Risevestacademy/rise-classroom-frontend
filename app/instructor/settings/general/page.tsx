import { GeneralSettings } from "@/components/settings/GeneralSettings";
import { generalSettingGroups } from "@/lib/general-settings";

export default function InstructorGeneralSettingsPage() {
  return <GeneralSettings groups={[generalSettingGroups[0]]} />;
}
