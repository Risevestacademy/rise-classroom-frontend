import { redirect } from "next/navigation";

import { instructorSettingsRoutes } from "@/lib/settings";

export default function InstructorSettingsPage() {
  redirect(instructorSettingsRoutes.general);
}
