import { promises as fs } from "fs";
import path from "path";
import crypto from "crypto";

/**
 * Lightweight per-shop persistence for Build A Combo discount rules.
 * Follows the same local-JSON pattern used by ai-data.server.js so the
 * feature works without a DB migration.
 */
const DATA_DIR = path.resolve("combo-data");
const FILE = path.join(DATA_DIR, "discounts.json");

async function readAll() {
  try {
    const raw = await fs.readFile(FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

async function writeAll(list) {
  try { await fs.mkdir(DATA_DIR, { recursive: true }); } catch { /* ok */ }
  await fs.writeFile(FILE, JSON.stringify(list, null, 2));
}

export async function listDiscounts(shop) {
  return (await readAll())
    .filter((d) => d.shop === shop)
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function createDiscount(shop, data) {
  const list = await readAll();
  const rec = {
    id: crypto.randomUUID(),
    shop,
    redemptions: 0,
    revenue: 0,
    createdAt: new Date().toISOString(),
    ...data,
  };
  list.push(rec);
  await writeAll(list);
  return rec;
}

export async function updateDiscount(shop, id, data) {
  const list = await readAll();
  const i = list.findIndex((d) => d.id === id && d.shop === shop);
  if (i < 0) return null;
  list[i] = { ...list[i], ...data };
  await writeAll(list);
  return list[i];
}

export async function deleteDiscount(shop, id) {
  const list = await readAll();
  await writeAll(list.filter((d) => !(d.id === id && d.shop === shop)));
}
