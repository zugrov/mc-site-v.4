import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JournalIndex, JournalPost, socialImage } from "../src/pages/Journal";
import { indexHead, postHead } from "./seo-head";
import { buildBlogPostPayload } from "./blog-post-payload";
import { loadPostSummaries } from "./blog-server";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const outDir = path.join(repoRoot, "blog");

// No client-side router or hydration in production. The site shell owns
// navigation, consent, the shared lead form and all journal interactions.
const template = fs.readFileSync(path.join(scriptDir, "journal.html"), "utf-8");

function renderRoute(
  headExtra: string,
  page: React.ReactElement,
  pageClass = "",
): string {
  return template
    .replace("{{journal-class}}", pageClass)
    .replace("<!--journal-head-->", () => headExtra)
    .replace("<!--journal-content-->", () => renderToStaticMarkup(page));
}

async function main() {
  const posts = loadPostSummaries();

  const indexHtml = renderRoute(indexHead(), <JournalIndex posts={posts} />);
  fs.writeFileSync(path.join(outDir, "index.html"), indexHtml, "utf-8");

  for (const summary of posts) {
    const payload = await buildBlogPostPayload(summary.slug, posts);
    if (!payload?.bodyHtml) throw new Error(`Не удалось собрать статью ${summary.slug}`);

    const slugDir = path.join(outDir, summary.slug);
    fs.mkdirSync(slugDir, { recursive: true });
    const html = renderRoute(
      postHead({ ...summary, ogImage: socialImage(summary) }),
      <JournalPost post={payload} />,
      "article-page",
    );
    fs.writeFileSync(path.join(slugDir, "index.html"), html, "utf-8");
  }

  console.log(`Prerendered blog: ${posts.length} posts → ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
