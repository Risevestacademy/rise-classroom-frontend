import { PasswordSecuritySection } from "@/components/profile/PersonalProfile";
import { SettingsPageTitle } from "@/components/settings/SettingsSection";
import { platformProfileRoutes } from "@/lib/platform-profile";

export default function PlatformSecurityPage() {
  return (
    <>
      <SettingsPageTitle
        backHref={platformProfileRoutes.personal}
        backLabel="Back to personal profile"
      >
        Security
      </SettingsPageTitle>
      <PasswordSecuritySection
        passwordHref={platformProfileRoutes.password}
        className="mt-6"
      />
    </>
  );
}
