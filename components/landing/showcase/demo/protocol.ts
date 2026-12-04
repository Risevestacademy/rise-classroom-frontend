/** Shared by the showcase page and the demo frame, without pulling the demo app into the page. */

export type DemoRole = "admin" | "mentor" | "instructor" | "student";

export const DEMO_ROLES: { value: DemoRole; label: string }[] = [
  { value: "admin", label: "Super admin" },
  { value: "mentor", label: "Mentor" },
  { value: "instructor", label: "Instructor" },
  { value: "student", label: "Student" },
];

export function isDemoRole(value: unknown): value is DemoRole {
  return DEMO_ROLES.some((role) => role.value === value);
}

/** What the showcase page sends the frame when a visitor picks a role. */
export const ROLE_MESSAGE = "rise-showcase-role";

/** What the frame tells the page when someone keeps scrolling with the app at its end. */
export const EDGE_MESSAGE = "rise-showcase-edge";

/**
 * What the frame sends the page, with the wheel's `dy` in pixels, once
 * someone scrolls hard against the app's end: they want the page to move on.
 */
export const LEAVE_MESSAGE = "rise-showcase-leave";
