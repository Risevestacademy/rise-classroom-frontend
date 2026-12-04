import { PersonalProfile } from "@/components/profile/PersonalProfile";

/* Security has its own page here, so the profile leaves it out. */
export default function PlatformPersonalProfilePage() {
  return <PersonalProfile passwordHref={null} />;
}
