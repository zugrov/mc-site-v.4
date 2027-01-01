import { useEffect, useState } from "react";
import { CTA } from "@/components/blog/CTA";
import { coverFallback, coverSrcSet } from "@/lib/cover-image";
import { PostMeta } from "@/components/blog/PostMeta";
import { ShareButtons } from "@/components/blog/ShareButtons";
import { TableOfContents } from "@/components/blog/TableOfContents";
import { SiteLayout } from "@/components/layout/SiteLayout";
import type { BlogPostPayload } from "@/types/global";

function getPost(initial?: BlogPostPayload | null): BlogPostPayload | null {
  if (initial) return initial;
  if (typeof window !== "undefined" && window.__BLOG_POST__) {
    return window.__BLOG_POST__;
  }
  return null;
}

function devSlugFromWindow(): string | null {
  if (typeof window === "undefined") return null;
  if (window.__BLOG_DEV_SLUG__) return window.__BLOG_DEV_SLUG__;
  const m = window.location.pathname.match(/\/blog\/([a-z0-9-]+)\/?$/);
  return m?.[1] ?? null;
}

function CoverCredit({ post }: { post: BlogPostPayload }) {
  const credit = post.coverCredit ?? "";
  const sourceLabel = "Wikimedia Commons";
  const licenseLabel = credit.includes("CC BY-SA 4.0")
    ? "CC BY-SA 4.0"
    : credit.includes("CC BY-SA 3.0")
      ? "CC BY-SA 3.0"
      : credit.includes("CC BY 4.0")
        ? "CC BY 4.0"
        : "";
  const sourceIndex = credit.indexOf(sourceLabel);
  const licenseIndex = licenseLabel ? credit.indexOf(licenseLabel) : -1;

  const creditNode =
    sourceIndex >= 0 && licenseIndex > sourceIndex ? (
      <>
        {credit.slice(0, sourceIndex)}
        {post.coverSourceUrl ? (
          <a
            href={post.coverSourceUrl}
            className="underline hover:text-teal-300"
            rel="noopener noreferrer"
            target="_blank"
          >
            {sourceLabel}
          </a>
        ) : (
          sourceLabel
        )}
        {credit.slice(sourceIndex + sourceLabel.length, licenseIndex)}
        {post.coverLicenseUrl ? (
          <a
            href={post.coverLicenseUrl}
            className="underline hover:text-teal-300"
            rel="noopener noreferrer"
            target="_blank"
          >
            {licenseLabel}
          </a>
        ) : (
          licenseLabel
        )}
        {credit.slice(licenseIndex + licenseLabel.length)}
      </>
    ) : (
      credit
    );

  return (
    <>
      {creditNode}
      {post.coverModificationNote
        ? `${/[.!?]$/.test(credit) ? " " : ". "}${post.coverModificationNote}`
        : null}
    </>
  );
}

export default function BlogPost({
  initialPost,
}: {
  initialPost?: BlogPostPayload | null;
}) {
  const [post, setPost] = useState<BlogPostPayload | null>(() =>
    getPost(initialPost),
  );
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (post) return;
    if (!import.meta.env.DEV) return;
    const slug = devSlugFromWindow();
    if (!slug) return;

    setLoading(true);
    fetch(`/blog/__dev/post/${slug}.json`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: BlogPostPayload | null) => {
        if (data?.slug) setPost(data);
      })
      .finally(() => setLoading(false));
  }, [post]);

  if (loading) {
    return (
      <SiteLayout>
        <p className="text-[#898e87]">Загрузка статьи…</p>
      </SiteLayout>
    );
  }

  if (!post) {
    return (
      <SiteLayout>
        <p>Статья не найдена.</p>
      </SiteLayout>
    );
  }

  const canonical =
    post.canonicalUrl ?? `https://maxima-consulting.ru/blog/${post.slug}/`;
  const pageUrl = canonical;
  const hasCoverCredit = Boolean(post.coverCredit);
  const showFullCover = hasCoverCredit || post.coverFit === "contain";

  return (
    <SiteLayout>
      <nav className="text-sm text-[#8b929c] mb-6">
        <a href="https://maxima-consulting.ru/" className="hover:text-teal-300">
          Главная
        </a>
        <span className="mx-2">→</span>
        <a href="/blog/" className="hover:text-teal-300">Статьи</a>
        <span className="mx-2">→</span>
        <span className="text-[#bfc2ba]">{post.title}</span>
      </nav>
      <div className="grid gap-10 lg:grid-cols-[1fr_240px]">
        <article>
          {showFullCover ? (
            <figure className="mb-8">
              <picture>
                <source
                  type="image/webp"
                  srcSet={coverSrcSet(post.coverImage)}
                  sizes="(min-width: 1024px) 832px, 100vw"
                />
                <img
                  src={coverFallback(post.coverImage).src}
                  alt=""
                  width={post.coverWidth ?? 1600}
                  height={post.coverHeight ?? 900}
                  className="w-full max-h-[560px] object-contain rounded-xl bg-[#111313]"
                  fetchPriority="high"
                />
              </picture>
              {hasCoverCredit ? (
                <figcaption className="mt-2 text-xs leading-relaxed text-[#8b929c]">
                  <CoverCredit post={post} />
                </figcaption>
              ) : null}
            </figure>
          ) : (
            <picture>
              <source
                type="image/webp"
                srcSet={coverSrcSet(post.coverImage)}
                sizes="(min-width: 1024px) 832px, 100vw"
              />
              <img
                src={coverFallback(post.coverImage).src}
                alt=""
                width={post.coverWidth ?? 1600}
                height={post.coverHeight ?? 900}
                className="w-full max-h-[360px] object-cover rounded-xl mb-8"
                fetchPriority="high"
              />
            </picture>
          )}
          <h1 className="text-3xl md:text-4xl font-bold font-[family-name:var(--font-display)] mb-4">
            {post.title}
          </h1>
          <PostMeta post={post} />
          <div
            className="blog-prose mt-8"
            dangerouslySetInnerHTML={{ __html: post.bodyHtml ?? "" }}
          />
          <div className="mt-8 lg:hidden">
            <CTA />
          </div>
          <div className="mt-8">
            <ShareButtons url={pageUrl} title={post.title} />
          </div>
        </article>
        <aside className="hidden lg:block self-start">
          <div className="sticky top-24 flex max-h-[calc(100vh-6.5rem)] flex-col gap-6">
            {post.toc && post.toc.length >= 3 && (
              <div className="min-h-0 overflow-y-auto overscroll-contain">
                <TableOfContents items={post.toc} />
              </div>
            )}
            <div className="shrink-0">
              <CTA />
            </div>
          </div>
        </aside>
      </div>
    </SiteLayout>
  );
}
