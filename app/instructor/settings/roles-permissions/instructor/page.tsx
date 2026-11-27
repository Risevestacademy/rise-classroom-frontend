import { notFound } from "next/navigation";

import { RolePermissions } from "@/components/settings/RolePermissions";
import { findAcademyRole } from "@/lib/role-permissions";
import { instructorSettingsRoutes } from "@/lib/settings";

export default function InstructorRolePermissionsPage() {
  const role = findAcademyRole("instructor");
  if (!role) notFound();

  return (
    <RolePermissions
      role={role}
      backHref={instructorSettingsRoutes.roles}
    />
  );
}
