"use client";

import * as React from "react";
import { useMutation } from "@tanstack/react-query";

import { api, ApiError } from "@/lib/api";
import { evaluatePassword } from "@/lib/password-strength";

export type ChangePasswordInput = {
  currentPassword: string;
  newPassword: string;
};

/** Works for every signed-in role. */
export function changePassword(input: ChangePasswordInput) {
  return api.post<{ success: boolean; message: string }>(
    "/auth/change-password",
    input
  );
}

function errorCode(error: unknown) {
  if (!(error instanceof ApiError)) return undefined;
  const { body } = error;
  return body && typeof body === "object" && "code" in body
    ? String((body as { code: unknown }).code)
    : undefined;
}

/** Where a failed change should be shown: under the current password, or for the whole form. */
export function getChangePasswordError(error: unknown) {
  if (errorCode(error) === "INVALID_PASSWORD") {
    return { field: "current" as const, message: "That isn't your current password." };
  }
  if (!(error instanceof ApiError)) {
    return {
      field: "form" as const,
      message: "We couldn't reach the server. Check your connection and try again.",
    };
  }
  return {
    field: "form" as const,
    message: error.message || "Couldn't update your password. Please try again.",
  };
}

/** The change-password form's state and save, shared by every role's password page. */
export function useChangePasswordForm() {
  const [fields, setFields] = React.useState<PasswordFields>(emptyFields);
  const [saved, setSaved] = React.useState(false);

  const { allRequirementsMet } = evaluatePassword(fields.next);
  const mismatch = fields.confirm.length > 0 && fields.confirm !== fields.next;
  const valid =
    fields.current.length > 0 && allRequirementsMet && fields.confirm === fields.next;

  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: () => {
      setFields(emptyFields);
      setSaved(true);
    },
  });

  const error = mutation.isError ? getChangePasswordError(mutation.error) : null;

  const setField = (key: keyof PasswordFields) => (value: string) => {
    setFields((current) => ({ ...current, [key]: value }));
    // Editing again clears the last attempt's error.
    if (mutation.isError) mutation.reset();
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || mutation.isPending) return;
    mutation.mutate({ currentPassword: fields.current, newPassword: fields.next });
  };

  return {
    fields,
    setField,
    submit,
    mismatch,
    canSubmit: valid && !mutation.isPending,
    isSaving: mutation.isPending,
    currentError: error?.field === "current" ? error.message : null,
    formError: error?.field === "form" ? error.message : null,
    saved,
    dismissSaved: React.useCallback(() => setSaved(false), []),
  };
}

export type PasswordFields = { current: string; next: string; confirm: string };

const emptyFields: PasswordFields = { current: "", next: "", confirm: "" };
