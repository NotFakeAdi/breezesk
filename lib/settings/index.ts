import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { db, schema } from "@/db";
import { TAGS } from "../cache";
import { parseSetting, SETTINGS_SCHEMAS, type SettingsKey, type SiteSettings } from "./schema";

/** All website settings, cached until an admin saves a change. */
export async function getSiteSettings(): Promise<SiteSettings> {
  "use cache";
  cacheLife("max");
  cacheTag(TAGS.settings);
  return loadSiteSettings();
}

/** Uncached read (admin forms). */
export async function loadSiteSettings(): Promise<SiteSettings> {
  const rows = await db().select().from(schema.siteSettings);
  const byKey = new Map(rows.map((r) => [r.key, r.value]));
  const out = {} as Record<SettingsKey, unknown>;
  for (const key of Object.keys(SETTINGS_SCHEMAS) as SettingsKey[]) {
    out[key] = parseSetting(key, byKey.get(key));
  }
  return out as SiteSettings;
}

/** Validates and stores one settings group. Caller must have checked admin auth. */
export async function writeSetting<K extends SettingsKey>(key: K, value: unknown): Promise<SiteSettings[K]> {
  const parsed = SETTINGS_SCHEMAS[key].parse(value) as SiteSettings[K];
  await db()
    .insert(schema.siteSettings)
    .values({ key, value: parsed })
    .onConflictDoUpdate({ target: schema.siteSettings.key, set: { value: parsed, updatedAt: new Date() } });
  return parsed;
}

export * from "./schema";
