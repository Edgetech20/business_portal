"use client";

import { useState } from "react";
import { buttonClass, secondaryClass } from "@/components/ui/button";
import { ActiveBadge, Badge } from "@/components/ui/data-table";
import { Facts, FormDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/ui/toast";
import { formatPhone } from "../transport/contact";
import { PasswordFields } from "./password-fields";
import { useAccount, WithAccount } from "./store";
import { ROLES } from "./user";

export function ProfilePage() {
  const { send } = useAccount();
  const [open, setOpen] = useState<"edit" | "password" | null>(null);
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const save = (path: string, message: string) => async (values: FormValues) => {
    const { id, errors } = await send("PUT", path, values);
    if (id) notify(message);
    return errors;
  };

  return (
    <WithAccount>
      {({ me }) => (
        <>
          <section className="rounded-media bg-canvas shadow-card">
            <div className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-5">
              <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-band-blue text-primary-deep"><Icon name="user" className="size-6" /></span>
              <div className="min-w-0">
                <h2 className="text-section break-words">{me.name}</h2>
                <div className="mt-1.5 flex gap-2"><Badge tone="info">{ROLES[me.role].name}</Badge><ActiveBadge active={me.active} /></div>
              </div>
              <div className="ml-auto flex flex-wrap gap-2.5">
                <button type="button" onClick={() => setOpen("password")} className={secondaryClass}><Icon name="key" className="size-4" />Change password</button>
                <button type="button" onClick={() => setOpen("edit")} className={buttonClass}><Icon name="edit" className="size-4" />Edit</button>
              </div>
            </div>
            <div className="p-5">
              <Facts className="grid-cols-1 sm:grid-cols-2 md:grid-cols-3" facts={[["Full name", me.name], ["Username", me.username], ["Email", me.email], ["Phone", formatPhone(me.phone)], ["Role", ROLES[me.role].name], ["Can open", ROLES[me.role].access.join(", ")]]} />
            </div>
          </section>
          {open === "edit" && (
            <FormDialog title="Edit profile" submitLabel="Save changes" onSubmit={save("/profile", "Profile updated")} onClose={close}>
              {(field) => (
                <>
                  <Field {...field("name")} label="Full name" defaultValue={me.name} maxLength={60} autoFocus />
                  <Field {...field("email")} label="Email" type="email" defaultValue={me.email} maxLength={120} />
                  <Field {...field("phone")} label="Phone (optional)" type="tel" defaultValue={me.phone} maxLength={16} />
                </>
              )}
            </FormDialog>
          )}
          {open === "password" && (
            <FormDialog title="Change password" submitLabel="Change password" onSubmit={save("/profile/password", "Password changed")} onClose={close}>
              {(field) => (
                <>
                  <div className="sm:col-span-2">
                    <Field {...field("current")} label="Current password" type="password" autoComplete="current-password" maxLength={200} autoFocus />
                  </div>
                  <PasswordFields field={field} />
                </>
              )}
            </FormDialog>
          )}
          {toast}
        </>
      )}
    </WithAccount>
  );
}
