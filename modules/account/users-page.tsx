"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { Badge, DataTable, statusColumn, statusFilter } from "@/components/ui/data-table";
import { ConfirmDialog, FormDialog, SelectField, ViewDialog, type FormValues } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Tabs } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/toast";
import { TwoLines } from "../transport/ledger/ledger-page";
import { formatPhone } from "../transport/contact";
import { PasswordFields } from "./password-fields";
import { useAccount, WithAccount } from "./store";
import { isOwner, ROLES, type Account, type Role, type User } from "./user";

const VIEWS = { users: "Users", roles: "Roles" };
const ROLE_LIST = Object.entries(ROLES) as [Role, (typeof ROLES)[Role]][];

export function UsersPage({ view }: { view?: string | string[] }) {
  const path = usePathname();
  const current = view === "roles" ? "roles" : "users";
  return (
    <WithAccount>
      {(account) =>
        isOwner(account.me) ? (
          <>
            <Tabs label="Users and roles" current={current} tabs={VIEWS} href={(key) => `${path}?view=${key}`} />
            {current === "roles" ? <Roles {...account} /> : <Users {...account} />}
          </>
        ) : (
          <p className="rounded-media bg-canvas p-5 text-body text-ink shadow-card">Only the owner can open this page.</p>
        )
      }
    </WithAccount>
  );
}

function Users({ me, users }: Account) {
  const { send } = useAccount();
  const [open, setOpen] = useState<{ mode: "view" | "form" | "delete"; row?: User } | null>(null);
  const [added, setAdded] = useState<number>();
  const [toast, notify] = useToast();
  const close = () => setOpen(null);
  const row = open?.row;
  const self = row?.id === me.id;

  async function save(values: FormValues) {
    const { id, errors } = await (row ? send("PUT", `/users/${row.id}`, values) : send("POST", "/users", values));
    if (!id) return errors;
    if (!row) setAdded(id);
    notify(`${values.name.trim()} ${row ? "updated" : "added"}`);
    return errors;
  }

  return (
    <>
      <DataTable
        noun={["user", "users"]}
        icon="people"
        rows={users}
        columns={[
          { label: "User", cell: ({ id, name, username }) => <TwoLines top={id === me.id ? `${name} (you)` : name} below={username} />, value: ({ name }) => name, compare: (a, b) => a.name.localeCompare(b.name) },
          { label: "Email", cell: ({ email }) => email || "–", value: ({ email }) => email },
          { label: "Phone", cell: ({ phone }) => formatPhone(phone) || "–", value: ({ phone }) => phone },
          { label: "Role", cell: ({ role }) => <Badge tone={role === "SUPER_ADMIN" ? "info" : "neutral"}>{ROLES[role].name}</Badge>, value: ({ role }) => ROLES[role].name, compare: (a, b) => ROLES[a.role].name.localeCompare(ROLES[b.role].name) },
          statusColumn,
        ]}
        name={({ name }) => name}
        emptyHint="Add the people who will use the portal."
        search={{ hint: "Search name, email or role", text: ({ name, username, email, phone, role }) => [name, username, email, phone, ROLES[role].name].join(" ") }}
        filter={statusFilter}
        added={added}
        onAdd={() => setOpen({ mode: "form" })}
        view={(one) => setOpen({ mode: "view", row: one })}
        onDelete={(one) => setOpen({ mode: "delete", row: one })}
      />
      {open?.mode === "view" && row && (
        <ViewDialog
          title={row.name}
          onEdit={() => setOpen({ mode: "form", row })}
          onClose={close}
          facts={[["Full name", row.name], ["Username", row.username], ["Email", row.email], ["Phone", formatPhone(row.phone)], ["Role", ROLES[row.role].name], ["Can open", ROLES[row.role].access.join(", ")], ["Status", row.active ? "Active" : "Inactive"]]}
        />
      )}
      {open?.mode === "form" && (
        <FormDialog title={row ? "Edit user" : "Add user"} submitLabel={row ? "Save changes" : "Add user"} onSubmit={save} onClose={close}>
          {(field) => (
            <>
              <Field {...field("name")} label="Full name" defaultValue={row?.name} maxLength={60} autoFocus />
              <Field {...field("username")} label="Username" defaultValue={row?.username} maxLength={30} autoCapitalize="none" spellCheck={false} />
              <Field {...field("email")} label="Email" type="email" defaultValue={row?.email} maxLength={120} />
              <Field {...field("phone")} label="Phone (optional)" type="tel" defaultValue={row?.phone} maxLength={16} />
              <SelectField {...field("role")} label="Role" defaultValue={row?.role} options={[["", "Choose a role"], ...ROLE_LIST.map(([key, { name }]): [string, string] => [key, name])]} />
              <SelectField {...field("active")} label="Status" defaultValue={row && !row.active ? "no" : "yes"} options={[["yes", "Active"], ["no", "Inactive"]]} />
              {!self && <PasswordFields field={field} optional={Boolean(row)} />}
            </>
          )}
        </FormDialog>
      )}
      {open?.mode === "delete" && row && (
        <ConfirmDialog
          title={self ? "Cannot delete this user" : "Delete this user?"}
          message={self ? "This is your own account, so you cannot delete it." : `${row.name} will no longer be able to use the portal. This cannot be undone.`}
          confirm={
            self
              ? undefined
              : {
                  label: "Delete",
                  danger: true,
                  run: async () => {
                    await send("DELETE", `/users/${row.id}`);
                    notify(`${row.name} deleted`);
                  },
                }
          }
          onClose={close}
        />
      )}
      {toast}
    </>
  );
}

/** The roles are fixed, so this only shows them. */
function Roles({ users }: Account) {
  return (
    <DataTable
      noun={["role", "roles"]}
      icon="people"
      rows={ROLE_LIST.map(([key, role], i) => ({ ...role, id: i + 1, users: users.filter((user) => user.role === key).length }))}
      columns={[
        { label: "Role", cell: ({ name }) => name, value: ({ name }) => name },
        { label: "Can open", cell: ({ access }) => <span className="flex gap-1.5">{access.map((one) => <Badge key={one} tone="info">{one}</Badge>)}</span>, value: ({ access }) => access.join(", ") },
        { label: "Users", cell: (role) => role.users, value: (role) => role.users, right: true },
      ]}
      name={({ name }) => name}
      emptyHint=""
    />
  );
}
