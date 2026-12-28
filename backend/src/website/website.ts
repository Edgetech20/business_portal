import { CONTACTS, imageType, MAX_IMAGE, ORIGINAL, readDetail, readQuestion, readSection, readTexts, type Contact, type Site } from "../../../modules/website/content.ts";
import { cleanDesign, picturesIn } from "../../../modules/website/design.ts";
import type { Prisma } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Call, type Routes } from "../http.ts";

/** What is on the website, for anyone. */
export async function readSite(db: Prisma.TransactionClient): Promise<Site> {
  const site = await readContent(db);
  return { ...site, sections: site.sections.filter(({ active }) => active) };
}

/** The same for the editor, with the sections that are off. */
export async function readContent(db: Prisma.TransactionClient): Promise<Site> {
  const orderBy = [{ place: "asc" }, { id: "asc" }] as const satisfies object[];
  const texts = await db.websiteText.findMany();
  const questions = await db.websiteQuestion.findMany({ orderBy, omit: { place: true } });
  const contacts = (await db.websiteContact.findMany({ orderBy, omit: { place: true } })).filter(({ kind }) => Object.hasOwn(CONTACTS, kind)) as Contact[];
  const sections = (await db.websiteSection.findMany({ orderBy, omit: { place: true } })).map((one) => ({ ...one, design: cleanDesign(JSON.parse(one.design)) }));
  return { texts: { ...ORIGINAL.texts, ...Object.fromEntries(texts.filter(({ name }) => Object.hasOwn(ORIGINAL.texts, name)).map(({ name, value }) => [name, value])) }, contacts, questions, sections };
}

export async function readImage(db: Prisma.TransactionClient, id: number) {
  const bytes = (await db.websitePicture.findUnique({ where: { id }, select: { bytes: true } }))?.bytes;
  if (!bytes) throw new Refused(404, "This picture was not found.");
  return { bytes, type: imageType(bytes) };
}

const select = { id: true };
const last = async (table: { aggregate: (query: { _max: { place: true } }) => Promise<{ _max: { place: number | null } }> }) => ((await table.aggregate({ _max: { place: true } }))._max.place ?? 0) + 1;

/** Puts one row a place earlier or later, and numbers all of them again. */
async function move({ ids: [id], form }: Call<Site>, rows: { id: number }[], save: (id: number, place: number) => Promise<unknown>) {
  find(rows, id);
  const order = rows.map((row) => row.id);
  const from = order.indexOf(id);
  const to = Math.max(0, Math.min(order.length - 1, from + (form.to === "up" ? -1 : 1)));
  order.splice(to, 0, ...order.splice(from, 1));
  for (const [i, one] of order.entries()) await save(one, i + 1);
  return { id };
}

async function saveSection({ form, body, db, lists }: Call<Site>, id?: number) {
  if (id) find(lists.sections, id);
  const { section, errors } = readSection(form, body.design);
  if (hasErrors(errors)) return { errors };
  const saved = await (id ? db.websiteSection.update({ where: { id }, data: section, select }) : db.websiteSection.create({ data: { ...section, place: await last(db.websiteSection) }, select }));
  // Pictures that no section uses any more. The newest may belong to one that is still being made
  const used = (await db.websiteSection.findMany({ select: { design: true } })).flatMap(({ design }) => picturesIn(cleanDesign(JSON.parse(design))));
  await db.websitePicture.deleteMany({ where: { id: { notIn: used }, at: { lt: new Date(Date.now() - 864e5) } } });
  return saved;
}

/** Changes to the website. app.ts lets only the owner reach them. */
export const website: Routes<Site> = {
  "PUT /texts": async ({ form, db }) => {
    const { texts, errors } = readTexts(form);
    if (hasErrors(errors)) return { errors };
    for (const [name, value] of Object.entries(texts)) await db.websiteText.upsert({ where: { name }, create: { name, value }, update: { value } });
    return { id: 1 };
  },
  "POST /questions": async ({ form, db }) => {
    const { question, errors } = readQuestion(form);
    return hasErrors(errors) ? { errors } : db.websiteQuestion.create({ data: { ...question, place: await last(db.websiteQuestion) }, select });
  },
  "PUT /questions/:id": async ({ ids: [id], form, db, lists }) => {
    find(lists.questions, id);
    const { question, errors } = readQuestion(form);
    return hasErrors(errors) ? { errors } : db.websiteQuestion.update({ where: { id }, data: question, select });
  },
  "POST /questions/:id/move": (call) => move(call, call.lists.questions, (id, place) => call.db.websiteQuestion.update({ where: { id }, data: { place }, select })),
  "DELETE /questions/:id": async ({ ids: [id], db }) => db.websiteQuestion.delete({ where: { id }, select }),
  "POST /contacts": async ({ form, db }) => {
    const { detail, errors } = readDetail(form);
    return hasErrors(errors) ? { errors } : db.websiteContact.create({ data: { ...detail, place: await last(db.websiteContact) }, select });
  },
  "PUT /contacts/:id": async ({ ids: [id], form, db, lists }) => {
    find(lists.contacts, id);
    const { detail, errors } = readDetail(form);
    return hasErrors(errors) ? { errors } : db.websiteContact.update({ where: { id }, data: detail, select });
  },
  "POST /contacts/:id/move": (call) => move(call, call.lists.contacts, (id, place) => call.db.websiteContact.update({ where: { id }, data: { place }, select })),
  "DELETE /contacts/:id": async ({ ids: [id], db }) => db.websiteContact.delete({ where: { id }, select }),
  "POST /pictures": async ({ body, db }) => {
    const bytes = Buffer.from(typeof body.data === "string" ? body.data : "", "base64");
    if (bytes.length > MAX_IMAGE) return { errors: { picture: "This picture is too large." } };
    return imageType(bytes) ? db.websitePicture.create({ data: { bytes }, select }) : { errors: { picture: "Choose a JPG, PNG or WebP picture." } };
  },
  "POST /sections": (call) => saveSection(call),
  "PUT /sections/:id": (call) => saveSection(call, call.ids[0]),
  "PUT /sections/:id/active": async ({ ids: [id], form, db, lists }) => {
    find(lists.sections, id);
    return db.websiteSection.update({ where: { id }, data: { active: form.active === "yes" }, select });
  },
  "POST /sections/:id/move": (call) => move(call, call.lists.sections, (id, place) => call.db.websiteSection.update({ where: { id }, data: { place }, select })),
  "DELETE /sections/:id": async ({ ids: [id], db }) => db.websiteSection.delete({ where: { id }, select }),
};
