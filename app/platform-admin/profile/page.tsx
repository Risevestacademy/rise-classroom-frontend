import { redirect } from "next/navigation";

import { platformProfileRoutes } from "@/lib/platform-profile";

export default function PlatformProfilePage() {
  redirect(platformProfileRoutes.personal);
}
