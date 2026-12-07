"use client";

/*
 * The help center every area shares: searchable answers, ways to reach us,
 * and what the person has already sent. The answers are written per role;
 * there's no help content API.
 */

import * as React from "react";
import { Accordion } from "@base-ui/react/accordion";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Mail } from "lucide-react";

import { feedbackForms, useFeedbackForms } from "@/components/FeedbackDialog";
import { SearchField } from "@/components/ui/search-field";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDate } from "@/app/admin/students/student-display";
import { feedbackQueries, feedbackTypeLabels } from "@/lib/feedback";

export const supportEmail = "support@riseclassroom.com";

export type Faq = { question: string; answer: string };

const cardClass = "rounded-xl border border-neutral-200 bg-white";
const sectionTitleClass = "text-base font-semibold text-neutral-800";

export function HelpCenter({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="flex flex-col gap-8">
      <Answers faqs={faqs} />
      <GetInTouch />
      <SentFeedback />
    </div>
  );
}

function Answers({ faqs }: { faqs: Faq[] }) {
  const [search, setSearch] = React.useState("");
  const words = search.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = faqs.filter((faq) => {
    const text = `${faq.question} ${faq.answer}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });

  return (
    <section aria-labelledby="help-answers" className="flex flex-col gap-3">
      <h2 id="help-answers" className={sectionTitleClass}>
        Common questions
      </h2>
      <SearchField
        value={search}
        onValueChange={setSearch}
        placeholder="Search for an answer"
      />
      {matches.length === 0 ? (
        <p className={`${cardClass} px-4 py-6 text-center text-sm text-neutral-500 sm:px-5`}>
          No answers match &ldquo;{search.trim()}&rdquo;. Try other words, or get in
          touch below.
        </p>
      ) : (
        <Accordion.Root className="flex flex-col gap-3">
          {matches.map((faq) => (
            <Accordion.Item key={faq.question} className={cardClass}>
              <Accordion.Header>
                <Accordion.Trigger className="group flex w-full items-center justify-between gap-3 px-4 py-4 text-left text-sm font-medium text-neutral-800 outline-none focus-visible:ring-2 focus-visible:ring-border-focus sm:px-5">
                  {faq.question}
                  <ChevronDown className="h-4 w-4 shrink-0 text-neutral-400 transition-transform group-data-[panel-open]:rotate-180" />
                </Accordion.Trigger>
              </Accordion.Header>
              <Accordion.Panel className="h-[var(--accordion-panel-height)] overflow-hidden transition-[height] duration-200 ease-out data-[ending-style]:h-0 data-[starting-style]:h-0">
                <p className="px-4 pb-4 text-sm text-neutral-500 sm:px-5">{faq.answer}</p>
              </Accordion.Panel>
            </Accordion.Item>
          ))}
        </Accordion.Root>
      )}
    </section>
  );
}

function GetInTouch() {
  const feedback = useFeedbackForms();

  return (
    <section aria-labelledby="help-contact" className="flex flex-col gap-3">
      <div>
        <h2 id="help-contact" className={sectionTitleClass}>
          Still need help?
        </h2>
        <p className="mt-1 text-sm text-neutral-500">
          Tell us what&apos;s wrong or what would make Rise Classroom better.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {feedbackForms.map(({ kind, label, icon: Icon }) => (
          <button
            key={kind}
            type="button"
            onClick={() => feedback.open(kind)}
            className={`${cardClass} flex cursor-pointer items-center gap-2.5 px-4 py-4 text-left text-sm font-medium text-neutral-800 outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-border-focus`}
          >
            <Icon className="h-5 w-5 shrink-0 text-neutral-500" />
            {label}
          </button>
        ))}
      </div>
      <a
        href={`mailto:${supportEmail}`}
        className={`${cardClass} flex items-center gap-3 px-4 py-4 text-sm outline-none hover:bg-neutral-50 focus-visible:ring-2 focus-visible:ring-border-focus sm:px-5`}
      >
        <Mail className="h-5 w-5 shrink-0 text-neutral-500" />
        <span className="text-neutral-500">
          Or email us at{" "}
          <span className="font-medium text-text-brand">{supportEmail}</span>
        </span>
      </a>
      {feedback.element}
    </section>
  );
}

function SentFeedback() {
  const sent = useQuery(feedbackQueries.mine({ limit: 5 }));
  const items = sent.data?.feedbacks ?? [];

  return (
    <section aria-labelledby="help-sent" className="flex flex-col gap-3">
      <h2 id="help-sent" className={sectionTitleClass}>
        Your feedback
      </h2>
      {sent.isPending ? (
        <Skeleton className="h-16 w-full rounded-xl" />
      ) : sent.isError ? (
        <p className="text-sm text-neutral-500">
          Couldn&apos;t load your feedback. Please refresh the page.
        </p>
      ) : items.length === 0 ? (
        <p className={`${cardClass} px-4 py-6 text-center text-sm text-neutral-500 sm:px-5`}>
          You haven&apos;t sent any feedback yet. What you send shows up here.
        </p>
      ) : (
        <ul className={`${cardClass} divide-y divide-neutral-200`}>
          {items.map((item) => (
            <li key={item.id} className="flex flex-col gap-1 px-4 py-3 sm:px-5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium text-neutral-800">
                  {feedbackTypeLabels[item.type]}
                  {item.category && (
                    <span className="font-normal text-neutral-500"> · {item.category}</span>
                  )}
                </span>
                <span className="shrink-0 text-neutral-400">{formatDate(item.createdAt)}</span>
              </div>
              {item.description && (
                <p className="line-clamp-2 text-sm text-neutral-500">{item.description}</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
