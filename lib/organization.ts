import { queryOptions } from "@tanstack/react-query";

import { api, type Envelope } from "@/lib/api";

/** Shape of `GET /admin/organization`: the superadmin's own academy. */
export type OrganizationProfile = {
  id: string;
  name: string;
  slug: string;
  status: "ACTIVE" | "SUSPENDED";
  /** Fitted within 512x512 as WebP; null until a logo is uploaded. */
  logo: string | null;
  createdAt: string;
  updatedAt: string;
};

export const organizationQueries = {
  mine: () =>
    queryOptions({
      queryKey: ["admin", "organization"] as const,
      queryFn: async () =>
        (await api.get<Envelope<OrganizationProfile>>("/admin/organization")).data,
    }),
};

/** Replaces the logo. Only a platform admin can rename the academy. */
export async function uploadOrganizationLogo(logo: File) {
  const body = new FormData();
  body.append("logo", logo);
  return (
    await api.patch<Envelope<OrganizationProfile>>("/admin/organization", body)
  ).data;
}
