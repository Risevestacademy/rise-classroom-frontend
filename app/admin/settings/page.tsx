import { redirect } from "next/navigation";

import { settingsHomeHref } from "@/lib/settings";

export default function SettingsPage() {
  redirect(settingsHomeHref);
}
