import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import BlogPost from "../src/pages/BlogPost";
import type { BlogPostPayload } from "../src/types/global";

function renderCredit(post: Partial<BlogPostPayload> & Pick<BlogPostPayload, "coverCredit">) {
  const payload: BlogPostPayload = {
    title: "Тест",
    description: "Описание",
    slug: "test-post",
    date: "2027-01-01",
    updatedAt: "2027-01-01",
    category: "Управленческий учёт",
    tags: ["тест"],
    coverImage: "/blog/images/blog/x-cover-1600.webp",
    author: "Максим Зугров",
    draft: false,
    readingTimeMinutes: 1,
    ...post,
  };
  return renderToStaticMarkup(React.createElement(BlogPost, { initialPost: payload }));
}

describe("подпись обложки BlogPost", () => {
  it("ссылается на CC BY-SA 3.0 по coverLicenseUrl", () => {
    const html = renderCredit({
      coverCredit: "Фото: Mehlauge, Wikimedia Commons, CC BY-SA 3.0",
      coverSourceUrl: "https://commons.wikimedia.org/wiki/File:Tischlerei_(Plau).JPG",
      coverLicenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    });
    expect(html).toContain('href="https://creativecommons.org/licenses/by-sa/3.0/"');
    expect(html).toContain(">CC BY-SA 3.0</a>");
    expect(html).toContain(
      'href="https://commons.wikimedia.org/wiki/File:Tischlerei_(Plau).JPG"',
    );
  });

  it("сохраняет ссылки на CC BY-SA 4.0 и CC BY 4.0", () => {
    const sa = renderCredit({
      coverCredit: "Фото: Author, Wikimedia Commons, CC BY-SA 4.0",
      coverSourceUrl: "https://commons.wikimedia.org/wiki/File:Example.jpg",
      coverLicenseUrl: "https://creativecommons.org/licenses/by-sa/4.0/",
    });
    expect(sa).toContain('href="https://creativecommons.org/licenses/by-sa/4.0/"');
    expect(sa).toContain(">CC BY-SA 4.0</a>");

    const by = renderCredit({
      coverCredit: "Фото: Author, Wikimedia Commons, CC BY 4.0",
      coverSourceUrl: "https://commons.wikimedia.org/wiki/File:Example.jpg",
      coverLicenseUrl: "https://creativecommons.org/licenses/by/4.0/",
    });
    expect(by).toContain('href="https://creativecommons.org/licenses/by/4.0/"');
    expect(by).toContain(">CC BY 4.0</a>");
  });
});
