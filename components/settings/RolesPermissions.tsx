import {
  SettingsLinkRow,
  SettingsPageTitle,
  SettingsSection,
} from "@/components/settings/SettingsSection";
import { academyRoles, type AcademyRole } from "@/lib/role-permissions";
import { settingsRoutes } from "@/lib/settings";

export function RolesPermissions({
  roles = academyRoles,
  basePath = settingsRoutes.roles,
}: {
  roles?: AcademyRole[];
  basePath?: string;
}): React.JSX.Element {
  return (
    <>
      <SettingsPageTitle>Roles &amp; Permissions</SettingsPageTitle>

      <SettingsSection title="Academy roles" className="gap-0 py-3">
        {roles.map((role) => (
          <SettingsLinkRow
            key={role.slug}
            href={`${basePath}/${role.slug}`}
            label={role.name}
          />
        ))}
      </SettingsSection>
    </>
  );
}
