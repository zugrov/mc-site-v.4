import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToString } from "react-dom/server";
import BlogIndex from "../src/pages/BlogIndex";
import BlogPost from "../src/pages/BlogPost";
import { indexHead, postHead } from "./seo-head";
import { buildBlogPostPayload } from "./blog-post-payload";
import { loadPostSummaries } from "./blog-server";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "../..");
const outDir = path.join(repoRoot, "blog");

/**
 * Клиентские улучшения без фреймворка: фильтр по категории, пагинация
 * списка и копирование ссылки. Инлайнится в каждую страницу —
 * отдельного запроса и блокировки рендера нет.
 */
const clientEnhancements = fs.readFileSync(
  path.join(scriptDir, "../src/client/enhancements.js"),
  "utf-8",
);

function renderRoute(
  template: string,
  headExtra: string,
  page: React.ReactElement,
): string {
  const body = renderToString(page);

  let html = template.replace(
    '<div id="root"></div>',
    `<div id="root">${body}</div>`,
  );
  html = html.replace("</head>", `${headExtra}</head>`);
  html = html.replace(
    "</body>",
    `<script>${clientEnhancements}</script></body>`,
  );
  if (!html.includes("/assets/cookie-consent.js")) {
    html = html.replace(
      "</head>",
      `  <script src="/assets/cookie-consent.js?v=20261216" defer></script>\n</head>`,
    );
  }
  return html;
}

async function main() {
  const viteTemplate = fs.readFileSync(path.join(outDir, "index.html"), "utf-8");
  const posts = loadPostSummaries();

  const indexHtml = renderRoute(
    viteTemplate,
    indexHead(),
    <BlogIndex initialPosts={posts} />,
  );
  fs.writeFileSync(path.join(outDir, "index.html"), indexHtml, "utf-8");

  for (const summary of posts) {
    const payload = await buildBlogPostPayload(summary.slug, posts);
    if (!payload) continue;

    const slugDir = path.join(outDir, summary.slug);
    fs.mkdirSync(slugDir, { recursive: true });
    const html = renderRoute(viteTemplate, postHead(summary), (
      <BlogPost initialPost={payload} />
    ));
    fs.writeFileSync(path.join(slugDir, "index.html"), html, "utf-8");
  }

  console.log(`Prerendered blog: ${posts.length} posts → ${outDir}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
