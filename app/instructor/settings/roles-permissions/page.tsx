import { RolesPermissions } from "@/components/settings/RolesPermissions";
import { findAcademyRole } from "@/lib/role-permissions";
import { instructorSettingsRoutes } from "@/lib/settings";

export default function InstructorRolesPermissionsPage() {
  const instructor = findAcademyRole("instructor");
  if (!instructor) {
    throw new Error("Instructor role settings are not configured.");
  }

  return (
    <RolesPermissions
      roles={[instructor]}
      basePath={instructorSettingsRoutes.roles}
    />
  );
}
