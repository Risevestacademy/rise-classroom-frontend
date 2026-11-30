import { describe, expect, it, vi } from "vitest";
import { screen } from "@testing-library/react";

import {
  EditProfileScreen,
  HelpScreen,
  ProfileOverviewScreen,
} from "@/components/student-settings/ProfileScreens";
import { ProfileSettingsProvider } from "@/components/student-settings/ProfileParts";
import { envelope, mockApi, renderWithClient, reply } from "@/test/utils";

const navigate = vi.hoisted(() => vi.fn());

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: navigate, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const me = {
  id: "m-1",
  firstName: "Amara",
  lastName: "Obi",
  displayName: null,
  phoneNumber: "+2348012345678",
  location: null,
  description: "Product designer. Ask me about portfolios.",
  email: "amara@example.com",
  image: null,
  role: "MENTOR",
  status: "ACTIVE",
  onboardedAt: null,
  createdAt: "2026-09-01T00:00:00.000Z",
  organization: { id: "o1", name: "Rise" },
  memberships: [],
};

const mentee = (id: string, name: string, cohort: string) => ({
  id: `mentorship-${id}`,
  assignedAt: "2026-11-05T07:26:13.769Z",
  student: {
    id: `profile-${id}`,
    cohort: { id: cohort, name: cohort },
    user: { id, name, email: `${id}@example.com` },
  },
});

function asMentor(ui: React.ReactElement) {
  return renderWithClient(
    <ProfileSettingsProvider role="mentor" basePath="/mentor/settings">
      {ui}
    </ProfileSettingsProvider>,
  );
}

describe("mentor profile page", () => {
  it("shows the mentor's details, students and bio", async () => {
    mockApi({
      "GET /me": envelope(me),
      "GET /mentors/my-mentees": envelope([
        mentee("s1", "Halima Obi", "Cohort 4"),
        mentee("s2", "Yusuf Balogun", "Cohort 4"),
      ]),
    });
    asMentor(<ProfileOverviewScreen />);

    expect(await screen.findAllByText("Amara Obi")).toHaveLength(2);
    expect(screen.getByText("Mentor")).toBeInTheDocument();
    expect(screen.getByText("amara@example.com")).toBeInTheDocument();
    expect(await screen.findByText("2 students")).toBeInTheDocument();
    expect(screen.getByText("Cohort 4")).toBeInTheDocument();
    expect(screen.getByText("Product designer. Ask me about portfolios.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Edit" })).toHaveAttribute(
      "href",
      "/mentor/settings/edit",
    );

    /* Student-only cards don't apply. */
    expect(screen.queryByText("Attendance")).not.toBeInTheDocument();
  });

  it("asks for a bio when there isn't one", async () => {
    mockApi({
      "GET /me": envelope({ ...me, description: null }),
      "GET /mentors/my-mentees": envelope([]),
    });
    asMentor(<ProfileOverviewScreen />);

    expect(await screen.findByRole("link", { name: "Add a bio" })).toHaveAttribute(
      "href",
      "/mentor/settings/edit",
    );
    expect(await screen.findByText("No students assigned yet")).toBeInTheDocument();
  });
});

describe("mentor edit profile page", () => {
  it("saves a new bio with PATCH /me", async () => {
    const api = mockApi({
      "GET /me": envelope(me),
      "PATCH /me": (body: unknown) =>
        reply(200, envelope({ ...me, ...Object.fromEntries(body as FormData) })),
    });
    const { user } = asMentor(<EditProfileScreen />);

    const bio = await screen.findByLabelText("Bio");
    expect(bio).toHaveValue("Product designer. Ask me about portfolios.");
    await user.clear(bio);
    await user.type(bio, "  Design mentor  ");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(navigate).toHaveBeenCalledWith("/mentor/settings?updated=1");
    const sent = api.bodies("PATCH /me")[0] as FormData;
    expect(sent.get("description")).toBe("Design mentor");
    expect(sent.has("phoneNumber")).toBe(false);
  });

  it("clears the bio by sending an empty description", async () => {
    const api = mockApi({
      "GET /me": envelope(me),
      "PATCH /me": () => reply(200, envelope({ ...me, description: null })),
    });
    const { user } = asMentor(<EditProfileScreen />);

    await user.clear(await screen.findByLabelText("Bio"));
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    const sent = api.bodies("PATCH /me")[0] as FormData;
    expect(sent.get("description")).toBe("");
  });

  it("has no track field, and counts the bio's characters", async () => {
    mockApi({ "GET /me": envelope(me) });
    asMentor(<EditProfileScreen />);

    await screen.findByLabelText("Bio");
    expect(screen.queryByLabelText("Track")).not.toBeInTheDocument();
    expect(screen.getByText(`${me.description.length}/1000`)).toBeInTheDocument();
    expect(screen.getByText("Update your display name, phone number and bio")).toBeInTheDocument();
  });
});

describe("mentor help page", () => {
  it("answers mentors' questions", () => {
    asMentor(<HelpScreen />);

    expect(screen.getByText("How do I schedule a session with my students?")).toBeInTheDocument();
    expect(screen.queryByText("Why can't my students see a module?")).not.toBeInTheDocument();
  });
});
