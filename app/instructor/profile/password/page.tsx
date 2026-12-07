"use client";

import * as React from "react";
import Link from "next/link";

import { PasswordStrengthMeter } from "@/components/PasswordStrengthMeter";
import { SettingsPageTitle } from "@/components/settings/SettingsSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordVisibilityToggle } from "@/components/ui/password-visibility-toggle";
import { SuccessToast } from "@/components/ui/toast";
import { useChangePasswordForm } from "@/lib/change-password";

export default function InstructorPasswordPage() {
  const form = useChangePasswordForm();

  return (
    <>
      <SettingsPageTitle
        backHref="/instructor/profile"
        backLabel="Back to personal profile"
      >
        Personal profile / Password
      </SettingsPageTitle>

      <form
        className="mt-6 max-w-[609px] rounded-2xl border border-neutral-200 bg-white p-4 sm:p-6"
        onSubmit={form.submit}
      >
        <h3 className="text-base text-text-primary">Change password</h3>

        <div className="mt-5">
            <div className="flex flex-col gap-5">
              <PasswordField
                id="current-password"
                label="Current password"
                value={form.fields.current}
                onChange={form.setField("current")}
              >
                {form.currentError && (
                  <p className="text-xs text-text-error">{form.currentError}</p>
                )}
              </PasswordField>
              <PasswordField
                id="new-password"
                label="New password"
                value={form.fields.next}
                onChange={form.setField("next")}
              >
                <PasswordStrengthMeter password={form.fields.next} />
              </PasswordField>
              <PasswordField
                id="confirm-password"
                label="Confirm new password"
                value={form.fields.confirm}
                onChange={form.setField("confirm")}
              >
                {form.mismatch && (
                  <p className="text-xs text-text-error">Passwords don&apos;t match.</p>
                )}
              </PasswordField>
            </div>

            {form.formError && (
              <p role="alert" className="mt-5 text-sm text-text-error">
                {form.formError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <Button render={<Link href="/instructor/profile" />} variant="secondary" type="button">
                Cancel
              </Button>
              <Button type="submit" disabled={!form.canSubmit}>
                {form.isSaving ? "Updating…" : "Update password"}
              </Button>
            </div>
        </div>
      </form>

      {form.saved && (
        <SuccessToast
          tone="success"
          title="Password updated"
          message="Use your new password the next time you sign in."
          onDismiss={form.dismissSaved}
        />
      )}
    </>
  );
}

function PasswordField({
  id,
  label,
  value,
  onChange,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  children?: React.ReactNode;
}) {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <label htmlFor={id} className="pt-2.5 text-sm font-medium text-neutral-800">
        {label}
      </label>
      <div className="flex w-full flex-col gap-1.5 sm:max-w-[274px]">
        <Input
          id={id}
          size="small"
          type={visible ? "basic" : "password"}
          leadingIcon={null}
          trailingIcon={
            <PasswordVisibilityToggle
              visible={visible}
              onToggle={() => setVisible((shown) => !shown)}
            />
          }
          value={value}
          autoComplete={id === "current-password" ? "current-password" : "new-password"}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
            onChange(event.target.value)
          }
        />
        {children}
      </div>
    </div>
  );
}
