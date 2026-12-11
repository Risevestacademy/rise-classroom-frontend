/**
 * SAMPLE DATA — not real.
 *
 * PENDING-BACKEND: the module page design has an "Instructor" card, but no
 * student endpoint returns the module's instructor yet. This fills the card so
 * the layout can be reviewed against the design.
 *
 * Only shown in local development (process.env.NODE_ENV === "development");
 * deployed builds show the cards' empty states.
 */

export const SHOW_MODULE_SAMPLE_DATA = process.env.NODE_ENV === "development";

export type ModuleInstructor = { name: string; email: string };

export function getSampleInstructor(): ModuleInstructor {
  return { name: "Tunde Bello", email: "tunde.bello@email.com" };
}
