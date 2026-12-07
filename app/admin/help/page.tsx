import type { Metadata } from "next";

import { AdminTopNav } from "@/components/AdminTopNav";
import { HelpCenter } from "@/components/help/HelpCenter";
import { adminFaqs } from "./faqs";

export const metadata: Metadata = { title: "Help center" };

export default function AdminHelpPage() {
  return (
    <>
      <AdminTopNav breadcrumb={["Overview", { label: "Help center", href: "/admin/help" }]} />
      <main className="flex min-w-0 flex-1 flex-col px-4 pt-6 pb-6 sm:px-6 lg:px-8">
        <h1 className="text-2xl font-semibold text-text-primary">Help center</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Answers to common questions, and ways to reach us
        </p>
        <div className="mt-6 w-full max-w-3xl">
          <HelpCenter faqs={adminFaqs} />
        </div>
      </main>
    </>
  );
}
