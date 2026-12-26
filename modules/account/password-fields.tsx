import type { FieldProps } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { MIN_PASSWORD } from "./user";

/** A new password, typed twice. */
export const PasswordFields = ({ field, optional }: { field: (name: string) => FieldProps; optional?: boolean }) => (
  <>
    <Field {...field("password")} label={optional ? "New password (optional)" : "New password"} type="password" autoComplete="new-password" maxLength={200} hint={`At least ${MIN_PASSWORD} characters`} />
    <Field {...field("again")} label="New password again" type="password" autoComplete="new-password" maxLength={200} />
  </>
);
