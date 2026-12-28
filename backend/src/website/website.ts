import { imageType, MAX_IMAGE, ORIGINAL, readQuestion, readSection, readTexts, type Site } from "../../../modules/website/content.ts";
import type { Prisma } from "../../generated/client.ts";
import { find, hasErrors, Refused, type Call, type Routes } from "../http.ts";

/** Everything on the website. Nothing in it is private. */
export async function readSite(db: Prisma.TransactionClient): Promise<Site> {
  const orderBy = [{ place: "asc" }, { id: "asc" }] as const satisfies object[];
  const texts = await db.websiteText.findMany();
  const questions = await db.websiteQuestion.findMany({ orderBy, omit: { place: true } });
  const sections = await db.websiteSection.findMany({ orderBy, omit: { place: true, bytes: true } });
  return { texts: { ...ORIGINAL.texts, ...Object.fromEntries(texts.filter(({ name }) => Object.hasOwn(ORIGINAL.texts, name)).map(({ name, value }) => [name, value])) }, questions, sections };
}

export async function readImage(db: Prisma.TransactionClient, id: number) {
  const bytes = (await db.websiteSection.findUnique({ where: { id }, select: { bytes: true } }))?.bytes;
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
  const { section, errors } = readSection(form);
  const bytes = Buffer.from(typeof body.data === "string" ? body.data : "", "base64");
  if (bytes.length > MAX_IMAGE) errors.picture = "This picture is too large.";
  else if (bytes.length && !imageType(bytes)) errors.picture = "Choose a JPG, PNG or WebP picture.";
  if (hasErrors(errors)) return { errors };
  const picture = bytes.length ? { bytes, image: Date.now().toString(36) } : form.noPicture === "yes" ? { bytes: null, image: "" } : {};
  return id ? db.websiteSection.update({ where: { id }, data: { ...section, ...picture }, select }) : db.websiteSection.create({ data: { ...section, image: "", ...picture, place: await last(db.websiteSection) }, select });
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
  "POST /sections": (call) => saveSection(call),
  "PUT /sections/:id": (call) => saveSection(call, call.ids[0]),
  "POST /sections/:id/move": (call) => move(call, call.lists.sections, (id, place) => call.db.websiteSection.update({ where: { id }, data: { place }, select })),
  "DELETE /sections/:id": async ({ ids: [id], db }) => db.websiteSection.delete({ where: { id }, select }),
};
