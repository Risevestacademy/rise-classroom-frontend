import { AppTopNav } from "@/components/AppTopNav";
import { TopNavSearch } from "@/components/search/SearchBox";

/* The top nav on every program admin page. The area has no calendar or notifications page. */
export function PlatformTopNav({ page, href }: { page: string; href: string }) {
  return (
    <AppTopNav
      basePath="/platform-admin"
      breadcrumb={["Overview", { label: page, href }]}
      showCalendar={false}
      notifications={false}
      search={<TopNavSearch scope="platform-admin" />}
    />
  );
}
