import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import matter from "gray-matter";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const contentDir = path.join(repoRoot, "content", "blog");

type UrlEntry = { loc: string; lastmod: string; priority: string; changefreq: string };

const cutawayRelease = "2026-12-29";
const staticPages: UrlEntry[] = [
  { loc: "https://maxima-consulting.ru/", lastmod: cutawayRelease, changefreq: "monthly", priority: "1.0" },
  {
    loc: "https://maxima-consulting.ru/financial-diagnostics",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.9",
  },
  {
    loc: "https://maxima-consulting.ru/nds-2026",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.9",
  },
  {
    loc: "https://maxima-consulting.ru/uslugi",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.9",
  },
  {
    loc: "https://maxima-consulting.ru/upravlenchesky-uchet",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/finansovaya-model",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/nalogovaya-optimizatsiya",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/cfo-light",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/advisory-dlya-sobstvennika",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/gajdy",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/blog/",
    lastmod: cutawayRelease,
    changefreq: "weekly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/gde-biznes-teryaet-dengi",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    loc: "https://maxima-consulting.ru/nds-2026-podgotovka",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.85",
  },
  {
    // Решение владельца 16.12.2026: страница индексируется, noindex снят.
    loc: "https://maxima-consulting.ru/premium/",
    lastmod: cutawayRelease,
    changefreq: "monthly",
    priority: "0.8",
  },
];

// Гайды: страницы индексируются, раньше в карту не попадали.
const guidePages: Array<[string, string]> = [
  ["5-shagov-nalogovoj-bezopasnosti", "2026-12-16"],
  ["5-signalov-poteri-upravlyaemosti", "2026-12-16"],
  ["ausn-bez-mifov", "2026-12-16"],
  ["droblenie-chek-list-gruppy", "2026-12-16"],
  ["kalkulyator-nds-i-pribyli", "2026-12-16"],
  ["nds-i-pribyl-usn-osno", "2026-12-16"],
  ["regionalnye-lgoty-usn", "2026-12-16"],
  ["upravlenchesky-uchet-s-nulya", "2026-12-16"],
];

const guideUrls: UrlEntry[] = guidePages.map(([slug, lastmod]) => ({
  loc: `https://maxima-consulting.ru/guides/${slug}/`,
  lastmod,
  changefreq: "monthly",
  priority: "0.6",
}));

function blogUrls(): UrlEntry[] {
  if (!fs.existsSync(contentDir)) return [];
  const urls: UrlEntry[] = [];
  for (const file of fs.readdirSync(contentDir)) {
    if (!file.endsWith(".mdx") && !file.endsWith(".md")) continue;
    const raw = fs.readFileSync(path.join(contentDir, file), "utf-8");
    const { data } = matter(raw);
    if (data.draft) continue;
    if (!data.slug || !data.updatedAt) continue;
    urls.push({
      loc: `https://maxima-consulting.ru/blog/${data.slug}/`,
      lastmod: data.updatedAt,
      changefreq: "monthly",
      priority: "0.7",
    });
  }
  return urls;
}

function toXml(entries: UrlEntry[]) {
  const body = entries
    .map(
      (u) => `  <url>
    <loc>${u.loc}</loc>
    <lastmod>${u.lastmod}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
}

const all = [...staticPages, ...guideUrls, ...blogUrls()];
const out = path.join(repoRoot, "sitemap.xml");
fs.writeFileSync(out, toXml(all), "utf-8");
console.log("Wrote sitemap.xml,", all.length, "URLs");
