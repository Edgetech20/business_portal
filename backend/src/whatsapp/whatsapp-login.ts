import type { AuthenticationState, SignalDataSet, SignalDataTypeMap } from "baileys";
import type { PrismaClient } from "../../generated/client.ts";

type Library = Pick<typeof import("baileys"), "initAuthCreds" | "BufferJSON" | "proto">;

/** Trader and Transport each link their own number. */
export type Office = "trading" | "transport";

/** Keeps the linked WhatsApp login in the database, so an update on web hosting does not unlink it. */
export async function readLogin(db: PrismaClient, { initAuthCreds, BufferJSON, proto }: Library, business: Office) {
  // One write at a time, as two at once can lock each other out
  let last: Promise<unknown> = Promise.resolve();
  function write(rows: Record<string, unknown>) {
    const work = last.then(() => {
      const names = Object.keys(rows);
      const data = names.filter((name) => rows[name] != null).map((name) => ({ business, name, value: JSON.stringify(rows[name], BufferJSON.replacer) }));
      return db.$transaction([db.whatsappLogin.deleteMany({ where: { business, name: { in: names } } }), db.whatsappLogin.createMany({ data })]);
    });
    last = work.catch(() => {});
    return work;
  }
  const parse = (value: string) => JSON.parse(value, BufferJSON.reviver);
  const saved = await db.whatsappLogin.findUnique({ where: { business_name: { business, name: "creds" } } });
  const state: AuthenticationState = {
    creds: saved ? parse(saved.value) : initAuthCreds(),
    keys: {
      async get<Type extends keyof SignalDataTypeMap>(type: Type, ids: string[]) {
        await last;
        const rows = await db.whatsappLogin.findMany({ where: { business, name: { in: ids.map((id) => `${type}-${id}`) } } });
        const found: Record<string, SignalDataTypeMap[Type]> = {};
        for (const { name, value } of rows) found[name.slice(type.length + 1)] = type === "app-state-sync-key" ? proto.Message.AppStateSyncKeyData.fromObject(parse(value)) : parse(value);
        return found;
      },
      async set(data: SignalDataSet) {
        await write(Object.fromEntries(Object.entries(data).flatMap(([type, rows]) => Object.entries(rows ?? {}).map(([id, value]) => [`${type}-${id}`, value]))));
      },
    },
  };
  return { state, saveCreds: () => write({ creds: state.creds }), saved: () => last };
}
