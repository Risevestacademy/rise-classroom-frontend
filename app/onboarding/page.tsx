"use client"

import Image from "next/image"
import Link from "next/link"

import { Button } from "@/components/ui/button"
import { AuthShell } from "@/components/AuthShell"
import { useOnboarding } from "@/components/onboarding/OnboardingProvider"

export default function OnboardingInvitePage() {
  const { details, copy, hrefFor } = useOnboarding()

  return (
    <AuthShell>
      <h1 className="text-xl font-bold text-neutral-800">
        {copy.inviteTitle(details.firstName)}
      </h1>

      <Image
        src="/onboarding-welcome.png"
        width={354}
        height={354}
        alt="Two people giving each other a high five"
        className="h-87.5 w-full rounded-2xl bg-surface-brand object-contain"
      />

      <div className="flex flex-col gap-6">
        <p className="text-lg font-semibold text-neutral-800">
          Your account is almost ready. Let&apos;s get you set up.
        </p>

        <Button
          variant="primary"
          size="lg"
          className="w-full cursor-pointer rounded-full"
          nativeButton={false}
          render={<Link href={hrefFor("/onboarding/create-account")} />}
        >
          Continue
        </Button>
      </div>
    </AuthShell>
  )
}
