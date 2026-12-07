"use client";

import * as React from "react";
import { useRouter } from "next/navigation";

import { SquareLock } from "@/assets/icons";
import { PasswordStrengthMeter } from "@/components/PasswordStrengthMeter";
import {
  SettingsPageTitle,
  settingsCardClass,
} from "@/components/settings/SettingsSection";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordVisibilityToggle } from "@/components/ui/password-visibility-toggle";
import { SuccessToast } from "@/components/ui/toast";
import { useChangePasswordForm } from "@/lib/change-password";
import { profileRoutes } from "@/lib/profile";
import { cn } from "@/lib/utils";

/* Defaults to the academy admin's page; other areas pass their own way back. */
export function ChangePassword({
  title = "Personal profile / Password",
  backHref = profileRoutes.personal,
  backLabel = "Back to personal profile",
}: {
  title?: string;
  backHref?: string;
  backLabel?: string;
}) {
  const router = useRouter();
  const form = useChangePasswordForm();

  return (
    <>
      <SettingsPageTitle backHref={backHref} backLabel={backLabel}>
        {title}
      </SettingsPageTitle>

      <form
        onSubmit={form.submit}
        className={cn(settingsCardClass, "mt-6 max-w-[609px] p-4")}
      >
        <h3 className="text-base text-text-primary">Change password</h3>

        <div className="mt-5 flex flex-col gap-5">
          <PasswordRow
            id="current-password"
            label="Current password"
            value={form.fields.current}
            onChange={form.setField("current")}
            autoComplete="current-password"
          >
            {form.currentError && (
              <p className="text-xs text-text-error">{form.currentError}</p>
            )}
          </PasswordRow>
          <PasswordRow
            id="new-password"
            label="New password"
            value={form.fields.next}
            onChange={form.setField("next")}
            autoComplete="new-password"
          >
            <PasswordStrengthMeter password={form.fields.next} />
          </PasswordRow>
          <PasswordRow
            id="confirm-password"
            label="Confirm new password"
            value={form.fields.confirm}
            onChange={form.setField("confirm")}
            autoComplete="new-password"
          >
            {form.mismatch && (
              <p className="text-xs text-text-error">
                Passwords don&apos;t match.
              </p>
            )}
          </PasswordRow>
        </div>

        {form.formError && (
          <p role="alert" className="mt-5 text-sm text-text-error">
            {form.formError}
          </p>
        )}

        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push(backHref)}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={!form.canSubmit}>
            {form.isSaving ? "Updating…" : "Update password"}
          </Button>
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

function PasswordRow({
  id,
  label,
  value,
  onChange,
  autoComplete,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: string;
  children?: React.ReactNode;
}) {
  const [visible, setVisible] = React.useState(false);

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
      <label
        htmlFor={id}
        className="font-work text-sm text-text-primary sm:pt-2.5"
      >
        {label}
      </label>
      <div className="flex w-full flex-col gap-1.5 sm:max-w-[274px]">
        <Input
          id={id}
          size="small"
          type={visible ? "basic" : "password"}
          leadingIcon={<SquareLock />}
          trailingIcon={
            <PasswordVisibilityToggle
              visible={visible}
              onToggle={() => setVisible((shown) => !shown)}
            />
          }
          autoComplete={autoComplete}
          placeholder="••••••••"
          value={value}
          onChange={(event: React.ChangeEvent<HTMLInputElement>) =>
            onChange(event.target.value)
          }
        />
        {children}
      </div>
    </div>
  );
}
