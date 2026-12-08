import {
  queryOptions,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import type { Cohort, Track } from "@/lib/admin";
import { api, type Envelope, type Paginated } from "@/lib/api";
import type { OnboardingStatus, UserStatus } from "@/lib/auth";

// Curriculum requests for instructors live in `features/curriculum/api.ts`,
// shared with admins.

export type WeeklyTaskStatus =
  "PENDING" | "IN_PROGRESS" | "SUBMITTED" | "REVIEWED" | "OVERDUE";

/** An instructor's assignment to one track within one cohort. */
export type InstructorTrack = {
  id: string;
  instructorId: string;
  trackId: string;
  cohortId: string;
  track: Track;
  cohort?: Cohort;
};

export type InstructorStudent = {
  id: string;
  enrollmentId: string;
  user: {
    id: string;
    name: string;
    email: string;
    status: UserStatus;
    onboardingStatus: OnboardingStatus;
  };
};

export type InstructorEnrollmentStudent = {
  studentProfileId: string;
  riskStatus: string;
  user: {
    id: string;
    firstName: string;
    lastName: string;
    displayName: string;
    email: string;
    status: UserStatus;
    image: string | null;
    phoneNumber: string | null;
    location: string | null;
    description: string | null;
  };
  enrollment: {
    id: string;
    status: string;
    enrolledAt: string;
    cohort: {
      id: string;
      name: string;
    };
    track: {
      id: string;
      name: string;
    };
  };
  progress: {
    lessons: {
      completed: number;
      total: number;
      percentage: number;
    };
    assignments: {
      total: number;
      submitted: number;
      graded: number;
      pending: number;
      missed: number;
      onHold: number;
    };
    weeklyTasks: {
      total: number;
      pending: number;
      inProgress: number;
      submitted: number;
      reviewed: number;
      overdue: number;
    };
  };
};

export type InstructorCurriculumProgressEnrollment = {
  enrollmentId: string;
  studentProfileId: string;
  cohort: { id: string; name: string };
  track: { id: string; name: string };
  totalLessons: number;
  completedLessons: number;
  percentage: number | null;
};

export type InstructorStudentCurriculumProgress = {
  userId: string;
  firstName: string;
  lastName: string;
  name: string;
  email: string;
  image: string | null;
  status: string;
  totalLessons: number;
  completedLessons: number;
  percentage: number | null;
  enrollments: InstructorCurriculumProgressEnrollment[];
};

export type InstructorCurriculumProgressLesson = {
  id: string;
  title: string;
  position: number;
  completed: boolean;
};

export type InstructorCurriculumProgressModule = {
  id: string;
  title: string;
  description: string;
  position: number;
  totalLessons: number;
  completedLessons: number;
  percentage: number | null;
  status: "NOT_STARTED" | "IN_PROGRESS" | "COMPLETED" | "NO_LESSONS";
  lessons: InstructorCurriculumProgressLesson[];
};

export type InstructorEnrollmentCurriculumProgress = {
  enrollmentId: string;
  studentProfileId: string;
  cohortId: string;
  trackId: string;
  totalLessons: number;
  completedLessons: number;
  percentage: number | null;
  curricula: {
    id: string;
    title: string;
    totalLessons: number;
    completedLessons: number;
    percentage: number | null;
    modules: InstructorCurriculumProgressModule[];
  }[];
};

export type InstructorCurriculumProgressFilters = {
  cohortId?: string;
  trackId?: string;
  search?: string;
};

export type InstructorStudentListItem = {
  id: string;
  enrollmentId: string;
  name: string;
  email: string;
  status: "Active" | "Inactive";
};

export function toInstructorStudentListItems(
  students: InstructorStudent[],
): InstructorStudentListItem[] {
  const byId = new Map<string, InstructorStudentListItem>();

  students.forEach(({ enrollmentId, user }) => {
    byId.set(user.id, {
      id: user.id,
      enrollmentId,
      name: user.name,
      email: user.email,
      status: user.status === "ACTIVE" ? "Active" : "Inactive",
    });
  });

  return Array.from(byId.values());
}

export type WeeklyTask = {
  id: string;
  title: string;
  description?: string | null;
  dueDate: string;
  status: WeeklyTaskStatus;
  submissionLink?: string | null;
  submittedAt?: string | null;
  isLate: boolean;
  reviewedAt?: string | null;
  feedback?: string | null;
  topic?: { id: string; title?: string } | null;
  /** Whoever assigned the task: an instructor, or the student's mentor. */
  instructor?: { id: string; name?: string } | null;
};

export type WeeklyTaskFilters = {
  cohortId?: string;
  trackId?: string;
  studentId?: string;
  status?: WeeklyTaskStatus;
  week?: string;
  page?: number;
  limit?: number;
};

export type NotificationRecord = {
  id: string;
  userId?: string;
  title: string;
  message?: string;
  body?: string;
  type?: string;
  isRead: boolean;
  readAt?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
};

export type NotificationFilters = {
  page?: number;
  limit?: number;
};

export type CreateNotificationPayload = {
  title: string;
  message?: string;
  body?: string;
  type?: string;
  metadata?: Record<string, unknown>;
};

export type PaginatedNotifications = Paginated<NotificationRecord> & {
  unreadCount?: number;
};

export type ReportType = "ASSESSMENT" | "ATTENDANCE" | "COMBINED";
export type ReportFormat = "PDF" | "CSV" | "XLSX";
export type ReportStatus = "PROCESSING" | "READY" | "FAILED";

export type AssessmentAnalyticsFilters = {
  cohortId: string;
  trackId: string;
  assignmentId?: string;
  fromDate?: string;
  toDate?: string;
};

export type AttendanceAnalyticsFilters = {
  cohortId: string;
  trackId: string;
  fromDate?: string;
  toDate?: string;
};

export type AssessmentReportFilters = AssessmentAnalyticsFilters;
export type AttendanceReportFilters = AttendanceAnalyticsFilters;
export type ReportHistoryFilters = ReportFilters;
export type ReportGenerationPayload = GenerateReportPayload;

export type GenerateReportPayload = {
  type: ReportType;
  format: ReportFormat;
  cohortId: string;
  trackId: string;
  assignmentId?: string;
  fromDate?: string;
  toDate?: string;
};

export type ReportFilters = {
  page?: number;
  limit?: number;
  type?: ReportType;
  status?: ReportStatus;
  cohortId?: string;
  trackId?: string;
};

export type ReportRecord = {
  id: string;
  type: ReportType;
  format: ReportFormat;
  status: ReportStatus;
  cohortId?: string;
  trackId?: string;
  cohort?: { id?: string; name?: string } | null;
  track?: { id?: string; name?: string } | null;
  assignmentId?: string | null;
  name?: string;
  title?: string;
  fromDate?: string | null;
  toDate?: string | null;
  previewUrl?: string | null;
  downloadUrl?: string | null;
  fileUrl?: string | null;
  shareToken?: string | null;
  error?: string | null;
  errorMessage?: string | null;
  createdAt?: string;
  updatedAt?: string;
  completedAt?: string | null;
};

export type ReportDownload = {
  signedUrl?: string;
  downloadUrl?: string;
  url?: string;
};

export type ReportShare = {
  shareToken: string;
  shareUrl?: string;
  url?: string;
};

async function listMyTracks() {
  const { data } =
    await api.get<Envelope<InstructorTrack[]>>("/instructor/tracks");

  return data;
}

async function listStudents(params: { cohortId?: string; trackId?: string }) {
  const { data } = await api.get<Envelope<InstructorStudent[]>>(
    "/instructor/students",
    { query: params },
  );

  return data;
}

async function listStudentCurriculumProgressPage(
  filters: InstructorCurriculumProgressFilters & {
    page: number;
    limit: number;
  },
) {
  const { data } = await api.get<
    Envelope<
      Paginated<InstructorStudentCurriculumProgress> & {
        hasNextPage: boolean;
      }
    >
  >("/instructor/students/curriculum-progress", { query: filters });

  return data;
}

async function listAllStudentCurriculumProgress(
  filters: InstructorCurriculumProgressFilters,
) {
  const firstPage = await listStudentCurriculumProgressPage({
    ...filters,
    page: 1,
    limit: 100,
  });
  const remainingPages = await Promise.all(
    Array.from({ length: Math.max(0, firstPage.totalPages - 1) }, (_, index) =>
      listStudentCurriculumProgressPage({
        ...filters,
        page: index + 2,
        limit: 100,
      }),
    ),
  );

  return [
    ...firstPage.items,
    ...remainingPages.flatMap((page) => page.items),
  ];
}

async function getEnrollmentCurriculumProgress(enrollmentId: string) {
  const { data } = await api.get<
    Envelope<InstructorEnrollmentCurriculumProgress>
  >(
    `/instructor/enrollments/${encodeURIComponent(enrollmentId)}/curriculum-progress`,
  );

  return data;
}

async function getEnrollmentStudent(enrollmentId: string) {
  const { data } = await api.get<Envelope<InstructorEnrollmentStudent>>(
    `/instructor/enrollments/${enrollmentId}/student`,
  );

  return data;
}

async function listWeeklyTasks(filters: WeeklyTaskFilters = {}) {
  const { data } = await api.get<Envelope<Paginated<WeeklyTask>>>(
    "/instructor/weekly-tasks",
    { query: filters },
  );

  return data;
}

/** Number of matching tasks, without pulling a full page of rows. */
async function countWeeklyTasks(filters: WeeklyTaskFilters = {}) {
  const { total } = await listWeeklyTasks({ ...filters, page: 1, limit: 1 });
  return total;
}

async function listNotifications(filters: NotificationFilters = {}) {
  const { data } = await api.get<Envelope<PaginatedNotifications>>(
    "/notifications",
    { query: filters },
  );

  return data;
}

async function getNotificationById(id: string) {
  const { data } = await api.get<Envelope<NotificationRecord>>(
    `/notifications/${id}`,
  );

  return data;
}

export async function createNotification(payload: CreateNotificationPayload) {
  const { data } = await api.post<Envelope<NotificationRecord>>(
    "/notifications",
    payload,
  );

  return data;
}

export async function markNotificationAsRead(id: string) {
  const { data } = await api.patch<Envelope<NotificationRecord>>(
    `/notifications/${id}/read`,
  );

  return data;
}

export async function markAllNotificationsAsRead() {
  return api.patch<{ success: boolean; message: string }>(
    "/notifications/read-all",
  );
}

export async function deleteNotificationById(id: string) {
  return api.delete<{ success: boolean; message: string }>(
    `/notifications/${id}`,
  );
}

export async function getAssessmentAnalytics(
  filters: AssessmentAnalyticsFilters,
) {
  const { data } = await api.get<Envelope<Record<string, unknown>>>(
    "/reports/assessment",
    { query: filters },
  );
  return data;
}

export async function getAttendanceAnalytics(
  filters: AttendanceAnalyticsFilters,
) {
  const { data } = await api.get<Envelope<Record<string, unknown>>>(
    "/reports/attendance",
    { query: filters },
  );
  return data;
}

export async function generateReport(payload: GenerateReportPayload) {
  const { data } = await api.post<Envelope<ReportRecord>>(
    "/reports/generate",
    payload,
  );
  return data;
}

export async function listReports(filters: ReportFilters = {}) {
  const { data } = await api.get<Envelope<Paginated<ReportRecord>>>(
    "/reports",
    { query: filters },
  );
  return data;
}

export async function getReportById(reportId: string) {
  const { data } = await api.get<Envelope<ReportRecord>>(
    `/reports/${reportId}`,
  );
  return data;
}

export async function regenerateReport(reportId: string) {
  const { data } = await api.post<Envelope<ReportRecord>>(
    `/reports/${reportId}/regenerate`,
  );
  return data;
}

export async function deleteReport(reportId: string) {
  return api.delete<{ success: boolean; message: string }>(
    `/reports/${reportId}`,
  );
}

export async function getReportDownload(reportId: string) {
  const { data } = await api.get<Envelope<ReportDownload>>(
    `/reports/${reportId}/download`,
  );
  return data;
}

export async function sendReport(reportId: string) {
  const { data } = await api.post<Envelope<ReportShare>>(
    `/reports/${reportId}/send`,
  );
  return data;
}

export async function getSharedReport(shareToken: string) {
  const { data } = await api.get<Envelope<ReportRecord>>(
    `/reports/shared/${shareToken}`,
  );
  return data;
}

export const fetchAssessmentAnalytics = getAssessmentAnalytics;
export const fetchAttendanceAnalytics = getAttendanceAnalytics;
export const createReport = generateReport;
export const getReport = getReportById;
export const downloadReport = getReportDownload;

export const instructorKeys = {
  myTracks: () => ["instructor", "tracks"] as const,
  curriculumProgress: (filters: InstructorCurriculumProgressFilters) =>
    ["instructor", "curriculum-progress", filters] as const,
  enrollmentCurriculumProgress: (enrollmentId: string) =>
    ["instructor", "enrollments", enrollmentId, "curriculum-progress"] as const,
  students: (params: { cohortId?: string; trackId?: string }) =>
    ["instructor", "students", params] as const,
  enrollmentStudent: (enrollmentId: string) =>
    ["instructor", "enrollments", enrollmentId, "student"] as const,
  weeklyTasks: (filters: WeeklyTaskFilters = {}) =>
    ["instructor", "weekly-tasks", filters] as const,
  weeklyTaskCount: (filters: WeeklyTaskFilters = {}) =>
    ["instructor", "weekly-tasks", "count", filters] as const,
  notifications: (filters: NotificationFilters = {}) =>
    ["instructor", "notifications", filters] as const,
  notificationDetail: (id: string) =>
    ["instructor", "notifications", "detail", id] as const,
  assessmentAnalytics: (filters: AssessmentAnalyticsFilters) =>
    ["instructor", "reports", "assessment", filters] as const,
  attendanceAnalytics: (filters: AttendanceAnalyticsFilters) =>
    ["instructor", "reports", "attendance", filters] as const,
  reports: (filters: ReportFilters = {}) =>
    ["instructor", "reports", "history", filters] as const,
  reportDetail: (reportId: string) =>
    ["instructor", "reports", "detail", reportId] as const,
  reportDownload: (reportId: string) =>
    ["instructor", "reports", "download", reportId] as const,
};

export const instructorQueries = {
  // Track assignments change rarely, so they can stay cached longer.
  myTracks: () =>
    queryOptions({
      queryKey: instructorKeys.myTracks(),
      queryFn: listMyTracks,
      staleTime: 5 * 60_000,
    }),

  curriculumProgress: (filters: InstructorCurriculumProgressFilters) =>
    queryOptions({
      queryKey: instructorKeys.curriculumProgress(filters),
      queryFn: () => listAllStudentCurriculumProgress(filters),
      enabled: Boolean(filters.trackId && filters.cohortId),
    }),

  enrollmentCurriculumProgress: (enrollmentId: string) =>
    queryOptions({
      queryKey: instructorKeys.enrollmentCurriculumProgress(enrollmentId),
      queryFn: () => getEnrollmentCurriculumProgress(enrollmentId),
      enabled: Boolean(enrollmentId),
    }),

  students: (params: { cohortId?: string; trackId?: string }) =>
    queryOptions({
      queryKey: instructorKeys.students(params),
      queryFn: () => listStudents(params),
      enabled: Boolean(params.trackId && params.cohortId),
    }),

  enrollmentStudent: (enrollmentId: string) =>
    queryOptions({
      queryKey: instructorKeys.enrollmentStudent(enrollmentId),
      queryFn: () => getEnrollmentStudent(enrollmentId),
      enabled: Boolean(enrollmentId),
    }),

  weeklyTasks: (filters: WeeklyTaskFilters = {}) =>
    queryOptions({
      queryKey: instructorKeys.weeklyTasks(filters),
      queryFn: () => listWeeklyTasks(filters),
    }),

  weeklyTaskCount: (filters: WeeklyTaskFilters = {}) =>
    queryOptions({
      queryKey: instructorKeys.weeklyTaskCount(filters),
      queryFn: () => countWeeklyTasks(filters),
    }),

  notifications: (filters: NotificationFilters = {}) =>
    queryOptions({
      queryKey: instructorKeys.notifications(filters),
      queryFn: () => listNotifications(filters),
    }),

  notificationDetail: (id: string) =>
    queryOptions({
      queryKey: instructorKeys.notificationDetail(id),
      queryFn: () => getNotificationById(id),
      enabled: Boolean(id),
    }),

  assessmentAnalytics: (filters: AssessmentAnalyticsFilters) =>
    queryOptions({
      queryKey: instructorKeys.assessmentAnalytics(filters),
      queryFn: () => getAssessmentAnalytics(filters),
      enabled: Boolean(filters.cohortId && filters.trackId),
    }),

  attendanceAnalytics: (filters: AttendanceAnalyticsFilters) =>
    queryOptions({
      queryKey: instructorKeys.attendanceAnalytics(filters),
      queryFn: () => getAttendanceAnalytics(filters),
      enabled: Boolean(filters.cohortId && filters.trackId),
    }),

  reports: (filters: ReportFilters = {}) =>
    queryOptions({
      queryKey: instructorKeys.reports(filters),
      queryFn: () => listReports(filters),
      refetchInterval: (query) =>
        query.state.data?.items.some((report) => report.status === "PROCESSING")
          ? 5_000
          : false,
    }),

  reportDetail: (reportId: string) =>
    queryOptions({
      queryKey: instructorKeys.reportDetail(reportId),
      queryFn: () => getReportById(reportId),
      enabled: Boolean(reportId),
      refetchInterval: (query) =>
        query.state.data?.status === "PROCESSING" ? 5_000 : false,
    }),

  reportDownload: (reportId: string) =>
    queryOptions({
      queryKey: instructorKeys.reportDownload(reportId),
      queryFn: () => getReportDownload(reportId),
      enabled: Boolean(reportId),
      retry: false,
    }),
};

const instructorNotificationFilters = { page: 1, limit: 50 };

/** Instructor notifications backed by the notifications API. */
export function useInstructorNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery(
    instructorQueries.notifications(instructorNotificationFilters),
  );
  const queryKey = instructorKeys.notifications(instructorNotificationFilters);
  const notifications = query.data?.items ?? [];

  const mutation = useMutation({
    mutationFn: async (id?: string): Promise<void> => {
      if (id) {
        await markNotificationAsRead(id);
      } else {
        await markAllNotificationsAsRead();
      }
    },
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<PaginatedNotifications>(
        queryKey,
        (current) =>
          current && {
            ...current,
            items: current.items.map((item) =>
              id === undefined || item.id === id
                ? { ...item, isRead: true }
                : item,
            ),
            unreadCount:
              id === undefined
                ? 0
                : Math.max(
                    0,
                    (current.unreadCount ??
                      current.items.filter((item) => !item.isRead).length) - 1,
                  ),
          },
      );
    },
    onError: () => queryClient.invalidateQueries({ queryKey }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey }),
  });

  function markRead(id?: string) {
    if (id && notifications.find((item) => item.id === id)?.isRead) return;
    mutation.mutate(id);
  }

  return {
    notifications,
    unreadCount:
      query.data?.unreadCount ??
      notifications.filter((item) => !item.isRead).length,
    isPending: query.isPending,
    isError: query.isError,
    refetch: query.refetch,
    markRead,
    isMarkReadError: mutation.isError,
  };
}
