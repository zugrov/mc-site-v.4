import { coverFallback, coverSrcSet } from "@/lib/cover-image";
import type { PostSummary } from "@shared/blog-types";

/** Ширина карточки в сетке списка: 3 колонки на десктопе, 2 на планшете, 1 на мобильном. */
const CARD_SIZES = "(min-width: 1024px) 355px, (min-width: 768px) 48vw, 92vw";

export function PostCard({
  post,
  priority = false,
  hidden = false,
}: {
  post: PostSummary;
  priority?: boolean;
  hidden?: boolean;
}) {
  const fallback = coverFallback(post.coverImage);
  return (
    <article
      hidden={hidden}
      data-post-card
      data-category={post.category}
      className="group flex flex-col rounded-xl border border-[var(--line)] bg-[#111313] overflow-hidden hover:border-teal-500/40 transition-colors"
    >
      <a href={`/blog/${post.slug}/`} className="block">
        <picture>
          <source
            type="image/webp"
            srcSet={coverSrcSet(post.coverImage)}
            sizes={CARD_SIZES}
          />
          <img
            src={fallback.src}
            alt=""
            width={post.coverWidth ?? fallback.width}
            height={post.coverHeight ?? fallback.width}
            className={
              post.coverCredit || post.coverFit === "contain"
                ? "h-44 w-full object-contain bg-[#111313]"
                : "h-44 w-full object-cover"
            }
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
          />
        </picture>
        <div className="p-5 flex flex-col gap-2 flex-1">
          <span className="text-xs uppercase tracking-wider text-teal-300/90">
            {post.category}
          </span>
          <h2 className="text-xl font-semibold font-[family-name:var(--font-display)] group-hover:text-teal-200">
            {post.title}
          </h2>
          <p className="text-sm text-[#898e87] line-clamp-3">{post.description}</p>
          <p className="mt-auto pt-3 text-xs text-[#8b929c]">
            {post.date} · {post.readingTimeMinutes} мин
          </p>
        </div>
      </a>
    </article>
  );
}
