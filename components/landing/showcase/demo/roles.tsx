"use client";

import * as React from "react";

import { AdminDashboard } from "@/app/admin/dashboard/AdminDashboard";
import AdminCohortsPage from "@/app/admin/cohorts/page";
import AdminStudentsPage from "@/app/admin/students/page";
import InstructorAssignmentsPage from "@/app/instructor/assignments/page";
import InstructorDashboardPage from "@/app/instructor/dashboard/page";
import MentorDashboardPage from "@/app/mentor/dashboard/page";
import MentorLiveSessionsPage from "@/app/mentor/live-sessions/page";
import MentorStudentsPage from "@/app/mentor/students/page";
import StudentAssignmentsPage from "@/app/student/assignments/page";
import StudentDashboardPage from "@/app/student/dashboard/page";
import StudentLearningPage from "@/app/student/my-learning/page";
import { AdminSetupProvider } from "@/components/admin-setup/AdminSetup";
import { AdminSidebar } from "@/components/AdminSidebar";
import { CalendarAreaProvider } from "@/components/calendar/CalendarArea";
import { ScheduleLiveSessionButton } from "@/components/calendar/LiveSessionForm";
import { InstructorNavbar } from "@/components/instructor-dashboard/InstructorNavbar";
import { InstructorNavProvider } from "@/components/instructor-dashboard/InstructorNavContext";
import { InstructorSidebar } from "@/components/instructor-dashboard/InstructorSidebar";
import { InstructorSetupProvider } from "@/components/instructor-setup/InstructorSetup";
import { CompanionProvider } from "@/components/mascot/Companion";
import { LiveSessionsScreen } from "@/components/LiveSessionsScreen";
import { MentorSidebar } from "@/components/MentorSidebar";
import { SidebarNavProvider } from "@/components/SidebarNavContext";
import { StudentNavProvider } from "@/components/StudentNavContext";
import { StudentSidebar } from "@/components/StudentSidebar";
import { StudentTopBar } from "@/components/StudentTopBar";
import { CurriculumScopeProvider } from "@/features/curriculum/scope";
import { SelectedCohortProvider } from "@/lib/selected-cohort";
import type { DemoRole } from "@/components/landing/showcase/demo/protocol";

/** A page's `searchParams` prop, from the frame's query string. */
type Search = Promise<Record<string, string>>;

type RoleDemo = {
  /** The pages a visitor can open; everything else in the sidebar is greyed out. */
  pages: Record<string, (search: Search) => React.ReactNode>;
  home: string;
  Shell: (props: { children: React.ReactNode }) => React.ReactNode;
};

/* Each shell is the client half of the role's app/<role>/layout.tsx; the
   server half (session gate, prefetching) has no place in a demo. */

function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <SelectedCohortProvider initialId="">
      <SidebarNavProvider>
        <AdminSetupProvider>
          <div className="flex min-h-screen w-full">
            <AdminSidebar />
            <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-neutral-50">{children}</div>
          </div>
        </AdminSetupProvider>
      </SidebarNavProvider>
    </SelectedCohortProvider>
  );
}

function MentorShell({ children }: { children: React.ReactNode }) {
  return (
    <SidebarNavProvider>
      <div className="flex min-h-screen w-full">
        <MentorSidebar />
        <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-neutral-50">
          <CalendarAreaProvider area="mentor">{children}</CalendarAreaProvider>
        </div>
      </div>
    </SidebarNavProvider>
  );
}

function InstructorShell({ children }: { children: React.ReactNode }) {
  return (
    <InstructorNavProvider>
      <InstructorSetupProvider>
        <div className="flex min-h-screen w-full">
          <InstructorSidebar />
          <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-neutral-50">{children}</div>
        </div>
      </InstructorSetupProvider>
    </InstructorNavProvider>
  );
}

function StudentShell({ children }: { children: React.ReactNode }) {
  return (
    <CompanionProvider>
      <StudentNavProvider>
        <div className="flex min-h-screen w-full">
          <StudentSidebar />
          <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-neutral-50">
            <StudentTopBar />
            <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
              <CalendarAreaProvider area="student">{children}</CalendarAreaProvider>
            </main>
          </div>
        </div>
      </StudentNavProvider>
    </CompanionProvider>
  );
}

export const ROLE_DEMOS: Record<DemoRole, RoleDemo> = {
  admin: {
    home: "/admin/dashboard",
    Shell: AdminShell,
    pages: {
      "/admin/dashboard": () => <AdminDashboard />,
      "/admin/students": () => <AdminStudentsPage />,
      "/admin/cohorts": (search) => <AdminCohortsPage searchParams={search} />,
    },
  },
  mentor: {
    home: "/mentor/dashboard",
    Shell: MentorShell,
    pages: {
      "/mentor/dashboard": () => <MentorDashboardPage />,
      "/mentor/students": () => <MentorStudentsPage />,
      "/mentor/live-sessions": () => <MentorLiveSessionsPage />,
    },
  },
  instructor: {
    home: "/instructor/dashboard",
    Shell: InstructorShell,
    pages: {
      "/instructor/dashboard": () => <InstructorDashboardPage />,
      "/instructor/assignments": (search) => (
        <CurriculumScopeProvider role="instructor">
          <InstructorAssignmentsPage searchParams={search} />
        </CurriculumScopeProvider>
      ),
      // app/instructor/live-sessions/page.tsx is a server component; this is what it renders.
      "/instructor/live-sessions": () => (
        <LiveSessionsScreen
          joinPath="/instructor/live"
          action={<ScheduleLiveSessionButton audience="instructor" />}
          openSessionId={null}
          topNav={<InstructorNavbar breadcrumb={["Teaching", { label: "Live sessions", href: "/instructor/live-sessions" }]} />}
        />
      ),
    },
  },
  student: {
    home: "/student/dashboard",
    Shell: StudentShell,
    pages: {
      "/student/dashboard": () => <StudentDashboardPage />,
      "/student/my-learning": () => <StudentLearningPage />,
      "/student/assignments": (search) => <StudentAssignmentsPage searchParams={search} />,
    },
  },
};
