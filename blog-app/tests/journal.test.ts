import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildBlogPostPayload } from "../scripts/blog-post-payload";
import { loadPostSummaries } from "../scripts/blog-server";
import { JournalIndex, JournalPost, socialImage } from "../src/pages/Journal";

const posts = loadPostSummaries();

describe("Журнал без клиентского роутера", () => {
  it("рендерит статьи и фильтры из актуального списка MDX", () => {
    const html = renderToStaticMarkup(React.createElement(JournalIndex, { posts }));
    expect(html.match(/class="post"/g)).toHaveLength(posts.length);
    for (const post of posts) {
      expect(html).toContain(`href="/blog/${post.slug}/"`);
      expect(html).toContain(`data-cat="${post.category}"`);
    }
    expect(html).toContain('id="query"');
    expect(html).toContain('id="empty"');
    expect(html).toContain('id="money-history"');
  });

  it("выводит оглавление, реальный чек-лист MDX и каноническую ссылку", async () => {
    const slug = "10-priznakov-narisovannye-cifry-v-otchetah";
    const post = await buildBlogPostPayload(slug, posts);
    expect(post?.bodyHtml).toBeTruthy();
    const html = renderToStaticMarkup(React.createElement(JournalPost, { post: post! }));
    expect(html).toContain(`data-copy-link="https://maxima-consulting.ru/blog/${slug}/"`);
    expect(html).toContain('id="signal-count"');
    expect(html.match(/type="checkbox" id="signal-\d+"/g)).toHaveLength(10);
    const anchors = [...html.matchAll(/href="#([^"]+)" data-level=/g)];
    expect(anchors.length).toBeGreaterThanOrEqual(3);
    for (const [, id] of anchors) expect(post!.bodyHtml).toContain(`id="${id}"`);
  });

  it("не теряет подпись и лицензию в обычной и редакционной обложках", () => {
    const article = posts.find((p) => p.slug === "sigarety-i-lapsha-dengi-tyurem")!;
    const html = renderToStaticMarkup(React.createElement(JournalPost, { post: article }));
    expect(html).toContain(article.coverCredit!);
    expect(html).toContain(article.coverLicenseUrl!);
    const plate = posts.find((p) => p.slug === "kamennye-dengi-ostrova-yap")!;
    const edited = renderToStaticMarkup(React.createElement(JournalPost, { post: plate }));
    expect(edited).toContain(socialImage(plate));
    expect(edited).toContain("Scot Nelson");
    expect(edited).toContain("creativecommons.org/publicdomain/zero/");
    const furniture = posts.find((p) => p.slug === "kak-mebelnyi-ceh-chut-ne-obankrotilsya")!;
    const furnitureHtml = renderToStaticMarkup(
      React.createElement(JournalPost, { post: furniture }),
    );
    expect(furnitureHtml).toContain(furniture.coverCredit!);
    expect(furnitureHtml).toContain(furniture.coverLicenseUrl!);
    expect(furnitureHtml).toContain("https://creativecommons.org/licenses/by-sa/3.0/");
  });
});
