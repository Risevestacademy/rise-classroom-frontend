import type { Faq } from "@/components/help/HelpCenter";

/* Draft answers for academy admins, using the app's own button names. */
export const adminFaqs: Faq[] = [
  {
    question: "How do I invite students?",
    answer:
      "Go to Students and click Invite students. Choose Invite Individually to add one person, or Upload file to invite many at once. Each student gets an email to set up their account.",
  },
  {
    question: "A student never got their invite. What can I do?",
    answer:
      "Students show as pending until they accept. Find them in Students, open the menu on their row and choose Resend invite. Ask them to check their spam folder too.",
  },
  {
    question: "How do I set up a new cohort?",
    answer:
      "Go to Cohorts and click Create cohort. Give it a name and dates, then invite students to it. Use the cohort picker at the top of the page to switch between cohorts.",
  },
  {
    question: "How do tracks and curriculum fit together?",
    answer:
      "A track is a path students follow, like Frontend or UI UX. Create tracks from Tracks, then build each track's lessons and assignments under Curriculum, or leave that to the track's instructors.",
  },
  {
    question: "How do I give a mentor their students?",
    answer:
      "Go to Mentors, open the menu on a mentor's row and choose Assign students. Each student has one mentor. To move a student to someone else, open their current mentor's profile and choose Reassign student on that student.",
  },
  {
    question: "What do On track, Needs attention and At risk mean?",
    answer:
      "Each student gets a score out of 100 from their class attendance and the assignments they've handed in since the cohort started. 70 and above is on track, 50 to 69 needs attention, and below 50 is at risk. Attendance only counts once at least 4 classes have been held.",
  },
  {
    question: "How do I let everyone know about something?",
    answer:
      "Post it from Announcements. To choose which updates people get by email or in the app, go to Settings and open Notifications.",
  },
  {
    question: "How do I change my password?",
    answer:
      "Open your profile from the menu at the top right, then go to Personal profile and choose Password.",
  },
];
