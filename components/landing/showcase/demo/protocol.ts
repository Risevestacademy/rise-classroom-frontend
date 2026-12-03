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

/** The size the app is laid out at inside the tablet: an 11-inch tablet in landscape. */
export const SCREEN = { width: 1194, height: 834 };
