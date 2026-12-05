import { redirect } from "next/navigation";

import { platformSettingsHomeHref } from "@/lib/platform-settings";

export default function PlatformSettingsPage() {
  redirect(platformSettingsHomeHref);
}
