import type { Metadata } from "next";

import { CONTACT_EMAIL, LegalPage, type LegalSection, Labelled, List, P, TextLink } from "@/components/landing/LegalPage";
import { pageMetadata } from "@/lib/site";

export const metadata: Metadata = pageMetadata({
  path: "/terms",
  title: "Terms and Conditions",
  description:
    "The terms that apply when you or your organization use Rise Classroom: accounts, plans and billing, live classes, your content, and acceptable use.",
});

/* A first draft for legal review, not yet approved. */
const updatedOn = "December 7, 2026";

const sections: LegalSection[] = [
  {
    id: "introduction",
    title: "Introduction",
    body: (
      <>
        <P>Welcome to Rise Classroom.</P>
        <P>
          These Terms and Conditions (&ldquo;Terms&rdquo;) govern your access
          to and use of Rise Classroom, including our website, web platform,
          mobile app, and related services (together, the &ldquo;Service&rdquo;).
          Rise Classroom (&ldquo;we,&rdquo; &ldquo;our,&rdquo; or
          &ldquo;us&rdquo;) provides the Service.
        </P>
        <P>
          By creating an account, accepting an invitation, or otherwise using
          the Service, you agree to these Terms. If you use the Service on
          behalf of an educational organization, you confirm that you have the
          authority to accept these Terms for that organization, and
          &ldquo;you&rdquo; includes the organization.
        </P>
        <P>
          If you do not agree to these Terms, please do not use the Service.
        </P>
      </>
    ),
  },
  {
    id: "who-can-use-rise-classroom",
    title: "Who can use Rise Classroom",
    body: (
      <>
        <P>
          You may use the Service if you can form a binding agreement under the
          laws that apply to you. Students under the age of majority may use
          the Service only through an educational organization, which is
          responsible for obtaining any consent required from a parent or
          guardian.
        </P>
        <P>
          You may not use the Service if we have previously suspended or
          closed your account for breaching these Terms.
        </P>
      </>
    ),
  },
  {
    id: "accounts-and-roles",
    title: "Accounts and roles",
    body: (
      <>
        <P>
          Each person who uses the Service has their own account and a role,
          such as administrator, instructor, mentor, or student. Your role
          determines the features and information you can access.
        </P>
        <List
          items={[
            "Give accurate information when you create your account, and keep it up to date.",
            "Keep your password private and do not share your account with anyone else.",
            "Tell us straight away if you think someone has accessed your account without permission.",
          ]}
        />
        <P>
          You are responsible for activity that takes place under your account.
        </P>
      </>
    ),
  },
  {
    id: "educational-organizations",
    title: "Educational organizations",
    body: (
      <>
        <P>
          Academies, bootcamps, schools, companies, and other organizations use
          Rise Classroom to run their programs. If you are an organization:
        </P>
        <List
          items={[
            "You decide who to invite, what roles they hold, and what programs, cohorts, and tracks they can access.",
            "You are responsible for the content you publish and for how your administrators, instructors, and mentors use the Service.",
            "You are responsible for having a lawful basis to share your learners' information with us, and for giving them any notices the law requires.",
          ]}
        />
        <P>
          If you joined Rise Classroom through an organization, that
          organization manages your access. It may change your role, move you
          between cohorts, or remove you from its programs. Questions about
          your program, grades, or enrollment should go to your organization.
        </P>
      </>
    ),
  },
  {
    id: "plans-and-billing",
    title: "Plans and billing",
    body: (
      <>
        <P>
          Rise Classroom is offered on the plans described on our{" "}
          <TextLink href="/pricing">pricing page</TextLink>. Each plan has its
          own limits, such as the number of students, cohorts, tracks, hours of
          live classes, and how long class recordings are kept.
        </P>
        <Labelled label="Starter">
          The Starter plan is free. We may change its limits or features, and
          we will give notice before a change that affects you.
        </Labelled>
        <Labelled label="Paid plans">
          Paid plans are billed monthly in advance, in the currency shown at
          checkout, and renew automatically until cancelled. Prices do not
          include taxes unless stated. Custom plans are priced and billed as
          agreed in writing with your organization.
        </Labelled>
        <Labelled label="Plan limits">
          If you reach a limit on your plan, some features may pause until the
          next billing period or until you move to a plan that fits your needs.
          We will not delete your content because you reached a limit.
        </Labelled>
        <Labelled label="Price changes">
          We will tell you at least 30 days before a price change takes effect
          on your plan. The new price applies from your next billing period
          after that notice.
        </Labelled>
        <Labelled label="Cancellation and refunds">
          You can cancel a paid plan at any time. Your plan stays active until
          the end of the billing period you have paid for and does not renew.
          Payments are non-refundable, including for partly used periods,
          except where the law requires otherwise.
        </Labelled>
        <Labelled label="Late payment">
          If a payment fails, we may move your organization to the Starter
          plan or pause paid features until the payment is made.
        </Labelled>
      </>
    ),
  },
  {
    id: "live-classes-and-recordings",
    title: "Live classes and recordings",
    body: (
      <>
        <P>
          Instructors can run live classes on Rise Classroom and may record
          them so students can watch them later.
        </P>
        <List
          items={[
            "Organizations and instructors who record a class are responsible for telling participants that it is being recorded and for obtaining any consent the law requires.",
            "Recordings are kept for the period included in your plan and are then deleted automatically. Download anything you want to keep before then, where your plan allows it.",
            "Do not record, copy, or share another participant's video, audio, or messages outside the Service without their permission.",
          ]}
        />
      </>
    ),
  },
  {
    id: "your-content",
    title: "Your content",
    body: (
      <>
        <P>
          &ldquo;Your content&rdquo; means anything you or your organization
          upload or create in the Service, such as curriculum, lessons,
          learning materials, assignments, submissions, feedback, messages,
          and recordings.
        </P>
        <P>
          You keep ownership of your content. You give us a limited licence to
          host, store, copy, display, and process it only as needed to provide,
          secure, and improve the Service for you, and as described in our{" "}
          <TextLink href="/privacy-policy">Privacy Policy</TextLink>.
        </P>
        <P>
          You confirm that you have the rights to the content you upload, and
          that it does not infringe anyone else&apos;s rights or break the law.
          We may remove content that breaches these Terms.
        </P>
      </>
    ),
  },
  {
    id: "acceptable-use",
    title: "Acceptable use",
    body: (
      <>
        <P>When you use Rise Classroom, you agree not to:</P>
        <List
          items={[
            "Harass, threaten, bully, or discriminate against other users.",
            "Upload content that is unlawful, harmful, sexually explicit, or that infringes someone else's intellectual property.",
            "Submit work that is not your own where your program does not allow it, or help others to cheat.",
            "Access accounts, programs, or information you have not been given permission to access.",
            "Upload viruses or malicious code, or try to disrupt, overload, or break the security of the Service.",
            "Scrape, copy, or resell the Service, or use it to build a competing product.",
            "Use the Service in any way that breaks the law.",
          ]}
        />
      </>
    ),
  },
  {
    id: "leafy-ai-and-early-access-features",
    title: "Leafy AI and early access features",
    body: (
      <>
        <P>
          Some plans include early access to features that are still being
          developed, such as Leafy AI. These features may change, be limited,
          or be withdrawn at any time.
        </P>
        <P>
          Responses generated by Leafy AI can be inaccurate or incomplete.
          Check them before relying on them, especially for grades, feedback,
          or decisions about a learner. Instructors and organizations remain
          responsible for the decisions they make.
        </P>
      </>
    ),
  },
  {
    id: "our-intellectual-property",
    title: "Our intellectual property",
    body: (
      <P>
        The Service, including its software, design, the Rise Classroom name
        and logo, and Leafy, belongs to us or our licensors. These Terms give
        you the right to use the Service as described here, and do not give
        you any other rights in it. If you send us feedback or suggestions, we
        may use them without any obligation to you.
      </P>
    ),
  },
  {
    id: "privacy",
    title: "Privacy",
    body: (
      <P>
        Our <TextLink href="/privacy-policy">Privacy Policy</TextLink> explains
        how we collect, use, and protect personal information when you use the
        Service. By using the Service, you acknowledge that your information
        will be handled as it describes.
      </P>
    ),
  },
  {
    id: "availability-and-changes",
    title: "Availability and changes to the service",
    body: (
      <P>
        We work to keep Rise Classroom available and reliable, but we cannot
        promise it will always be uninterrupted or free of errors. We may need
        to pause the Service for maintenance or updates. We regularly improve
        the Service and may add, change, or remove features. If a change
        significantly reduces what your paid plan includes, we will tell you in
        advance.
      </P>
    ),
  },
  {
    id: "suspension-and-closing-accounts",
    title: "Suspension and closing accounts",
    body: (
      <>
        <P>
          You can stop using the Service at any time. Organizations can close
          their workspace by contacting us.
        </P>
        <P>
          We may suspend or close an account if it breaches these Terms, if
          payment is overdue, or if we need to do so to protect other users,
          the Service, or to comply with the law. Where it is reasonable, we
          will warn you first and give you a chance to fix the problem.
        </P>
        <P>
          When an account or workspace is closed, we delete or anonymize its
          information as described in our{" "}
          <TextLink href="/privacy-policy#data-retention">Privacy Policy</TextLink>.
          Export anything you want to keep before closing.
        </P>
      </>
    ),
  },
  {
    id: "disclaimers",
    title: "Disclaimers",
    body: (
      <P>
        To the extent the law allows, the Service is provided &ldquo;as
        is&rdquo; and &ldquo;as available,&rdquo; without warranties of any
        kind. Rise Classroom provides tools for teaching and learning; we are
        not responsible for the content of programs run by organizations or
        for the learning outcomes, certificates, or qualifications they offer.
      </P>
    ),
  },
  {
    id: "limitation-of-liability",
    title: "Limitation of liability",
    body: (
      <>
        <P>
          To the extent the law allows, we are not liable for indirect or
          consequential losses, such as lost profits, lost revenue, or lost
          data, arising from your use of the Service.
        </P>
        <P>
          Our total liability for any claim relating to the Service is limited
          to the amount you paid us for the Service in the 12 months before the
          claim arose. Nothing in these Terms limits liability that cannot be
          limited by law.
        </P>
      </>
    ),
  },
  {
    id: "indemnity",
    title: "Indemnity",
    body: (
      <P>
        If you use the Service on behalf of an organization, the organization
        agrees to cover our reasonable costs and losses arising from a claim
        that its content, or its users&apos; use of the Service, breaches these
        Terms or the law.
      </P>
    ),
  },
  {
    id: "governing-law",
    title: "Governing law",
    body: (
      <P>
        These Terms are governed by the laws of the Federal Republic of
        Nigeria. Before taking formal action, we both agree to try to resolve
        any dispute informally by contacting each other. If that does not
        work, the courts of Nigeria will have jurisdiction.
      </P>
    ),
  },
  {
    id: "changes-to-these-terms",
    title: "Changes to these terms",
    body: (
      <P>
        We may update these Terms from time to time. When we do, we will change
        the &ldquo;Updated&rdquo; date at the top of this page. If the changes
        are significant, we will let you know by email or through a notice on
        the platform before they take effect. If you keep using the Service
        after that, you accept the updated Terms.
      </P>
    ),
  },
  {
    id: "contact-us",
    title: "Contact Us",
    body: (
      <P>
        If you have questions about these Terms, email us at{" "}
        <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>.
      </P>
    ),
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms and Conditions" updatedOn={updatedOn} sections={sections} />;
}
