import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";

import type { CohortSummary } from "@/app/admin/cohorts/cohort-data";
import { adminKeys, cacheUserUpdate, type AdminUser, type Cohort } from "@/lib/admin";
import { cacheCohortUpdate, cohortKeys, refreshCohortLists } from "@/lib/cohorts";

const cohort: Cohort = {
  id: "c1",
  name: "Cohort 2026",
  year: "2026",
  status: "ONGOING",
  startDate: "2026-01-01T00:00:00.000Z",
  endDate: "2026-12-31T00:00:00.000Z",
  createdAt: "",
  updatedAt: "2026-06-01T00:00:00.000Z",
};

const summary = (id: string): CohortSummary => ({
  id,
  name: id,
  status: "active",
  startDate: "",
  endDate: "",
  students: 40,
  tracks: 4,
  progress: 50,
  daysLeft: 30,
  daysToStart: 0,
});

const stale = (client: QueryClient, key: readonly unknown[]) =>
  client.getQueryState(key)?.isInvalidated ?? false;

describe("cacheCohortUpdate", () => {
  it("writes the saved cohort into its views without reloading its people", () => {
    const client = new QueryClient();
    const detailKey = cohortKeys.detail("c1");
    client.setQueryData(adminKeys.cohorts(), [cohort, { ...cohort, id: "c2" }]);
    client.setQueryData(cohortKeys.summaries(), [summary("c1"), summary("c2")]);
    client.setQueryData(detailKey, { ...summary("c1"), studentList: ["kept"] });
    client.setQueryData(adminKeys.cohorts("ONGOING"), [cohort]);
    client.setQueryData(cohortKeys.trackIds("c1"), ["t1"]);

    const completed = { ...cohort, status: "COMPLETED" as const };
    cacheCohortUpdate(client, completed);

    expect(client.getQueryData<Cohort[]>(adminKeys.cohorts())?.[0].status).toBe("COMPLETED");
    expect(client.getQueryData(adminKeys.cohort("c1"))).toEqual(completed);
    const [first, second] = client.getQueryData<CohortSummary[]>(cohortKeys.summaries())!;
    expect(first).toMatchObject({ status: "completed", progress: 100, students: 40, tracks: 4 });
    expect(second).toEqual(summary("c2"));
    expect(client.getQueryData(detailKey)).toMatchObject({
      status: "completed",
      studentList: ["kept"],
    });
    expect(stale(client, detailKey)).toBe(false);
    expect(stale(client, cohortKeys.trackIds("c1"))).toBe(false);
    expect(stale(client, adminKeys.cohorts("ONGOING"))).toBe(true);
  });
});

describe("refreshCohortLists", () => {
  it("only asks for the lists again", () => {
    const client = new QueryClient();
    client.setQueryData(adminKeys.cohorts(), [cohort]);
    client.setQueryData(cohortKeys.summaries(), [summary("c1")]);
    client.setQueryData(cohortKeys.detail("c1"), summary("c1"));
    client.setQueryData(cohortKeys.trackIds("c1"), ["t1"]);

    refreshCohortLists(client);

    expect(stale(client, adminKeys.cohorts())).toBe(true);
    expect(stale(client, cohortKeys.summaries())).toBe(true);
    expect(stale(client, cohortKeys.detail("c1"))).toBe(false);
    expect(stale(client, cohortKeys.trackIds("c1"))).toBe(false);
  });
});

describe("cacheUserUpdate", () => {
  const user = {
    id: "u1",
    name: "Ada Obi",
    firstName: "Ada",
    lastName: "Obi",
    email: "ada@example.com",
    status: "ACTIVE",
    studentProfile: [{ cohort: { id: "c1", name: "Cohort" } }],
  } as AdminUser;
  const page = (items: AdminUser[]) => ({ items, page: 1, limit: 10, total: items.length, totalPages: 1 });

  function seeded() {
    const client = new QueryClient();
    client.setQueryData(adminKeys.users({ role: "STUDENT" }), page([user]));
    client.setQueryData(adminKeys.users({ role: "STUDENT", status: "ACTIVE" }), page([user]));
    client.setQueryData(adminKeys.user("u1"), user);
    client.setQueryData(adminKeys.userCount({ role: "STUDENT" }), 1);
    return client;
  }

  it("updates the user everywhere and keeps what the reply leaves out", () => {
    const client = seeded();
    cacheUserUpdate(
      client,
      { id: "u1", name: "Ada Eze", lastName: "Eze" } as AdminUser,
      { statusChanged: false },
    );

    const listed = client.getQueryData<{ items: AdminUser[] }>(adminKeys.users({ role: "STUDENT" }));
    expect(listed?.items[0]).toMatchObject({ name: "Ada Eze", lastName: "Eze", firstName: "Ada" });
    expect(listed?.items[0].studentProfile).toEqual(user.studentProfile);
    expect(client.getQueryData<AdminUser>(adminKeys.user("u1"))?.name).toBe("Ada Eze");
    expect(stale(client, adminKeys.userCount({ role: "STUDENT" }))).toBe(false);
  });

  it("asks for counts and status-filtered lists again when the status changes", () => {
    const client = seeded();
    cacheUserUpdate(client, { ...user, status: "SUSPENDED" }, { statusChanged: true });

    expect(stale(client, adminKeys.userCount({ role: "STUDENT" }))).toBe(true);
    expect(stale(client, adminKeys.users({ role: "STUDENT", status: "ACTIVE" }))).toBe(true);
    expect(stale(client, adminKeys.users({ role: "STUDENT" }))).toBe(false);
  });
});
