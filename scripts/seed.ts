/**
 * Seeds starting data.
 *
 *   npm run db:seed                     # default categories + homepage layout (safe, idempotent)
 *   npm run db:seed -- --demo           # ALSO adds 18 clearly-labelled sample articles + generated images
 *   npm run db:seed -- --remove-demo    # deletes every sample article and sample image
 *
 * Sample articles carry the tag "sample" and a visible "Sample article" callout;
 * sample images are stored as `breezesk-sample-*.jpg`. The article text and the
 * image drawings live in scripts/demo/.
 *
 * --demo and --remove-demo refuse to run against a non-local DATABASE_URL unless
 * --allow-remote is also passed (a warning with the database host is printed
 * first). For example, to load or remove the samples on the live site:
 *
 *   npm run db:seed -- --demo --allow-remote --env-file=.env.production.local
 *   npm run db:seed -- --remove-demo --allow-remote --env-file=.env.production.local
 *
 * Sample page-view analytics are only generated for a local database.
 */
import "./_env";
import { and, count, eq, inArray, like, notExists, or } from "drizzle-orm";
import sharp from "sharp";
import { db, schema } from "../db";
import { createArticle, publishArticle, getEditorArticle, ensureTags } from "../lib/articles/service";
import { DEFAULT_SECTIONS } from "../lib/homepage/schema";
import { finalizeUpload } from "../lib/media/service";
import { slugify } from "../lib/slug";
import { storage } from "../lib/storage";
import type { JSONContent } from "../lib/content/types";
import { DEMO_ARTICLES, DEMO_IMAGES, DEMO_IMAGE_KEYS, demoImageSvg, sampleNotice, type DemoKit, type ImageKey } from "./demo";

const args = new Set(process.argv.slice(2));

const CATEGORIES = [
  { name: "Markets & Technical Analysis", short: "Markets", slug: "markets", description: "Charts, levels, market structure and the reasoning behind trades." },
  { name: "Philosophy", short: "Philosophy", slug: "philosophy", description: "On judgement, uncertainty, attention and how to live with both." },
  { name: "Discoveries", short: "Discoveries", slug: "discoveries", description: "Things found along the way — tools, books, ideas, places." },
  { name: "Research & Findings", short: "Research", slug: "research", description: "Longer investigations, data work and what came out of it." },
  { name: "Perspectives", short: "Perspectives", slug: "perspectives", description: "Opinions, arguments and positions, held loosely." },
  { name: "Journal", short: "Journal", slug: "journal", description: "Working notes and dispatches from the desk." },
];

async function seedDefaults() {
  const [{ n: catCount }] = await db().select({ n: count() }).from(schema.categories);
  if (catCount === 0) {
    await db()
      .insert(schema.categories)
      .values(CATEGORIES.map(({ short: _short, ...c }, i) => ({ ...c, position: i })));
    console.log(`  ✓ Created ${CATEGORIES.length} categories`);
    // Short labels for the top navigation (editable under Website → Navigation).
    await db()
      .insert(schema.siteSettings)
      .values({ key: "navigation", value: { items: CATEGORIES.map((c) => ({ label: c.short, href: `/category/${c.slug}` })) } })
      .onConflictDoNothing();
  } else console.log("  · Categories already exist — skipped");

  const [{ n: secCount }] = await db().select({ n: count() }).from(schema.homepageSections);
  if (secCount === 0) {
    await db()
      .insert(schema.homepageSections)
      .values(DEFAULT_SECTIONS.map((s, i) => ({ ...s, position: i, enabled: true })));
    console.log("  ✓ Created default homepage layout");
  } else console.log("  · Homepage layout already exists — skipped");
}

/* ------------------------------ demo ------------------------------------ */

const SAMPLE_TAG = "Sample";
const SAMPLE_FILE_PREFIX = "breezesk-sample-";
const SAMPLE_CREDIT = "BreezeSK";
/** Alt text used by the first version of the demo images, so older samples are still removed. */
const LEGACY_SAMPLE_ALT = "Abstract monochrome sample illustration";
const DAY = 86_400_000;

function databaseHost(): string {
  try {
    return new URL(process.env.DATABASE_URL ?? "").host || "unknown host";
  } catch {
    return "unknown host";
  }
}

/**
 * Demo commands only touch a non-local database when --allow-remote is passed.
 * Returns true when the database is remote (and allowed).
 */
function guardRemote(action: string): boolean {
  if (/@(127\.0\.0\.1|localhost|\[::1\])[:/]/.test(process.env.DATABASE_URL ?? "")) return false;
  const host = databaseHost();
  if (!args.has("--allow-remote")) {
    throw new Error(`Refusing to ${action} on a non-local database (${host}). Pass --allow-remote if you really mean it.`);
  }
  console.warn(`  ! --allow-remote: about to ${action} on the REMOTE database at ${host}`);
  return true;
}

/** Renders one of the generated sample images and runs it through the normal upload pipeline. */
async function makeImage(key: ImageKey): Promise<string> {
  const jpeg = await sharp(Buffer.from(demoImageSvg(key))).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toBuffer();
  const [row] = await db()
    .insert(schema.media)
    .values({ storageKey: `pending/${crypto.randomUUID()}`, filename: `${SAMPLE_FILE_PREFIX}${key}.jpg`, mimeType: "image/jpeg", sizeBytes: jpeg.length, status: "pending", alt: DEMO_IMAGES[key].alt })
    .returning();
  const incoming = `incoming/${row.id}`;
  await db().update(schema.media).set({ storageKey: incoming }).where(eq(schema.media.id, row.id));
  await storage().put(incoming, jpeg, "image/jpeg");
  const item = await finalizeUpload(row.id);
  await db().update(schema.media).set({ caption: "Generated image for the sample articles.", credit: SAMPLE_CREDIT }).where(eq(schema.media.id, item.id));
  return item.id;
}

async function seedDemo(remote: boolean) {
  const [{ n }] = await db().select({ n: count() }).from(schema.tags).where(eq(schema.tags.slug, "sample"));
  if (n) {
    console.log("  · Sample content already present — skipped (use --remove-demo first to regenerate)");
    return;
  }
  const admin = await db().query.users.findFirst();
  if (!admin) throw new Error("Create the admin first: npm run admin:create");

  console.log(`  … generating ${DEMO_IMAGE_KEYS.length} sample images`);
  const ids: string[] = [];
  for (const key of DEMO_IMAGE_KEYS) ids.push(await makeImage(key));
  const rows = await db().select().from(schema.media).where(inArray(schema.media.id, ids));
  const media = new Map(DEMO_IMAGE_KEYS.map((key, i) => [key, rows.find((r) => r.id === ids[i])!]));
  const image = (key: ImageKey) => {
    const m = media.get(key)!;
    return { mediaId: m.id, src: storage().publicUrl(m.storageKey), alt: m.alt, width: m.width, height: m.height };
  };
  const kit: DemoKit = {
    fig: (key, caption, align = "wide"): JSONContent => ({ type: "figure", attrs: { ...image(key), caption, credit: SAMPLE_CREDIT, align } }),
    gallery: (keys, caption, columns = 3): JSONContent => ({ type: "gallery", attrs: { images: keys.map(image), caption, columns } }),
  };

  const cats = Object.fromEntries((await db().select().from(schema.categories)).map((c) => [c.slug, c.id]));
  const created: string[] = [];
  // Oldest first, so creation order matches publication order.
  for (const a of [...DEMO_ARTICLES].sort((x, y) => y.daysAgo - x.daysAgo)) {
    const tags = await ensureTags([SAMPLE_TAG, ...a.tags]);
    const id = await createArticle(admin.id, { title: a.title });
    const article = await getEditorArticle(id);
    if (!article) continue;
    const res = await publishArticle({
      id,
      baseVersion: article.version,
      userId: admin.id,
      publishAt: new Date(Date.now() - a.daysAgo * DAY).toISOString(),
      state: {
        ...article.state,
        title: a.title,
        excerpt: a.excerpt,
        categoryId: cats[a.category] ?? null,
        coverImageId: media.get(a.cover)!.id,
        layout: a.layout,
        featured: !!a.featured,
        tagIds: tags.map((t) => t.id),
        content: { type: "doc", content: [sampleNotice, ...a.body(kit)] },
      },
    });
    if (res.ok) {
      created.push(id);
      console.log(`  ✓ ${a.title}`);
    } else {
      // Don't leave an untagged draft behind that --remove-demo could not find.
      await db().delete(schema.articles).where(eq(schema.articles.id, id));
      console.log(`  ✗ ${a.title}: ${res.error}`);
    }
  }
  console.log(`  ✓ Added ${created.length} sample articles and ${ids.length} sample images`);

  if (remote) {
    console.log("  · Remote database: no sample analytics added. Public pages refresh within about five minutes.");
    return;
  }
  // A few weeks of page views so the dashboard can be reviewed locally (sample articles only).
  for (let d = 0; d < 21; d++) {
    const day = new Date(Date.now() - d * DAY).toISOString().slice(0, 10);
    for (const articleId of created) {
      await db().insert(schema.articleViewsDaily).values({ articleId, day, views: Math.floor(Math.random() * 40) }).onConflictDoNothing();
    }
    await db().insert(schema.siteViewsDaily).values({ day, pathGroup: "home", views: 60 + Math.floor(Math.random() * 80) }).onConflictDoNothing();
  }
}

async function removeDemo() {
  let articles = 0;
  const [tag] = await db().select().from(schema.tags).where(eq(schema.tags.slug, "sample"));
  if (tag) {
    const rows = await db().select({ id: schema.articleTags.articleId }).from(schema.articleTags).where(eq(schema.articleTags.tagId, tag.id));
    if (rows.length) await db().delete(schema.articles).where(inArray(schema.articles.id, rows.map((r) => r.id)));
    articles = rows.length;
    await db().delete(schema.tags).where(eq(schema.tags.id, tag.id));
  }

  const media = await db()
    .select()
    .from(schema.media)
    .where(or(like(schema.media.filename, `${SAMPLE_FILE_PREFIX}%`), and(eq(schema.media.credit, SAMPLE_CREDIT), eq(schema.media.alt, LEGACY_SAMPLE_ALT))));
  for (const m of media) {
    await storage().delete(m.storageKey).catch(() => {});
    await db().delete(schema.media).where(eq(schema.media.id, m.id));
  }

  // Tags the samples used, once no remaining article uses them (only after samples were actually removed).
  const demoTagSlugs = [...new Set(DEMO_ARTICLES.flatMap((a) => a.tags))].map((name) => slugify(name, 60));
  const emptyTags = tag
    ? await db()
        .delete(schema.tags)
        .where(
          and(
            inArray(schema.tags.slug, demoTagSlugs),
            notExists(db().select({ one: schema.articleTags.tagId }).from(schema.articleTags).where(eq(schema.articleTags.tagId, schema.tags.id))),
          ),
        )
        .returning({ name: schema.tags.name })
    : [];

  if (!tag && !media.length && !emptyTags.length) console.log("  · No sample content found");
  else console.log(`  ✓ Removed ${articles} sample articles, ${media.length} sample images and ${emptyTags.length} unused tags`);
}

async function main() {
  console.log("Seeding BreezeSK …");
  // Checked before any database work, so a refusal changes nothing.
  if (args.has("--remove-demo")) {
    guardRemote("remove sample content");
    await removeDemo();
  } else if (args.has("--demo")) {
    const remote = guardRemote("add sample content");
    await seedDefaults();
    await seedDemo(remote);
  } else {
    await seedDefaults();
  }
  console.log("Done.");
  process.exit(0);
}

main().catch((err) => {
  console.error(`\n  ${err instanceof Error ? err.message : err}\n`);
  process.exit(1);
});
