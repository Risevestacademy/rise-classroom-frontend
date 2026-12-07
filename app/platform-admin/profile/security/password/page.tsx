import { ChangePassword } from "@/components/profile/ChangePassword";
import { platformProfileRoutes } from "@/lib/platform-profile";

export default function PlatformChangePasswordPage() {
  return (
    <ChangePassword
      title="Security / Password"
      backHref={platformProfileRoutes.security}
      backLabel="Back to security"
    />
  );
}
