import { RoleGate } from "@/components/RoleGate";
import { InstructorNavProvider } from "@/components/instructor-dashboard/InstructorNavContext";
import { InstructorSidebar } from "@/components/instructor-dashboard/InstructorSidebar";
import { InstructorSetupProvider } from "@/components/instructor-setup/InstructorSetup";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <RoleGate role="INSTRUCTOR">
      <InstructorNavProvider>
        <InstructorSetupProvider>
          <div className="flex min-h-screen w-full">
            <InstructorSidebar />
            <div className="flex min-h-screen w-full min-w-0 flex-1 flex-col bg-neutral-50">
              {children}
            </div>
          </div>
        </InstructorSetupProvider>
      </InstructorNavProvider>
    </RoleGate>
  );
}