import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const pageUrl = "https://streamtoearn.io/gifts?region=PH";
console.log("Fetching", pageUrl);
const html = await fetch(pageUrl, { headers: { "user-agent": "Mozilla/5.0" } }).then(r => r.text());

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

const re = /<img\b[^>]*?src="([^"]+tiktokcdn[^"]+)"[^>]*?alt="([^"]+?)"|<img\b[^>]*?alt="([^"]+?)"[^>]*?src="([^"]+tiktokcdn[^"]+)"/g;
const byName = new Map();
for (const m of html.matchAll(re)) {
  let url, alt;
  if (m[1] && m[2]) { url = m[1]; alt = m[2]; }
  else { alt = m[3]; url = m[4]; }
  const name = alt.replace(/\s*TikTok gift\s*$/i, "").trim();
  if (!name || !url) continue;
  if (!byName.has(name)) byName.set(name, url);
}
console.log("Found", byName.size, "unique gifts with images");

await mkdir("public/gifts", { recursive: true });

const manifest = {};
let saved = 0, failed = 0;
const entries = [...byName.entries()];
const CONC = 8;
for (let i = 0; i < entries.length; i += CONC) {
  const batch = entries.slice(i, i + CONC);
  await Promise.all(batch.map(async ([name, url]) => {
    const id = slug(name);
    if (!id) return;
    try {
      const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0", referer: "https://streamtoearn.io/" } });
      if (!res.ok) { failed++; return; }
      const buf = Buffer.from(await res.arrayBuffer());
      await writeFile(path.join("public/gifts", `${id}.webp`), buf);
      manifest[name] = `/gifts/${id}.webp`;
      saved++;
    } catch (e) {
      failed++;
    }
  }));
  if (i % 80 === 0) console.log(`progress ${i}/${entries.length} saved=${saved} failed=${failed}`);
}
await writeFile("scripts/gift_manifest.json", JSON.stringify(manifest, null, 2));
console.log(`Done. saved=${saved} failed=${failed} total=${entries.length}`);
console.log("Manifest written to scripts/gift_manifest.json");
