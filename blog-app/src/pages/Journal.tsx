import type { PostSummary } from "@shared/blog-types";
import { coverSrcSet } from "@/lib/cover-image";
import type { BlogPostPayload } from "@/types/global";

// The six covers in the front-page issue also accompany the articles.
// For all other posts and future publications the MDX frontmatter wins.
type EditionArt = {
  src: string;
  alt?: string;
  caption?: string;
  credit?: string;
  source?: string;
};

const art: Record<string, EditionArt> = {
  "pribyl-est-a-deneg-net": { src: "/assets/cutaway/still-profit.webp" },
  "kassovyj-razryv-prognoz-30-60-dnej": { src: "/assets/cutaway/still-flow.webp" },
  "realnaya-marzha-po-klientam": { src: "/assets/cutaway/still-margin.webp" },
  "poeziya-podozhdet-yachmen-i-dolgi-mezhdurechya": {
    src: "/assets/cutaway/collection/clay-cover.webp",
    alt: "Шумерская глиняная табличка с пиктограммами и круглыми оттисками",
    caption: "Счёт на глине. Междуречье, около 3100–2900 гг. до н. э.",
    credit: "The Met, 1988.433.2",
    source: "https://www.metmuseum.org/art/collection/search/327384",
  },
  "pochemu-zoloto-stalo-dengami": {
    src: "/assets/cutaway/collection/gold-cover.webp",
    alt: "Профиль богини Афины в шлеме на золотой монете Александра Македонского",
    caption: "Золотой статер. Македония, 336–323 гг. до н. э.",
    credit: "The Met, 09.9.1",
    source: "https://www.metmuseum.org/art/collection/search/248131",
  },
  "kamennye-dengi-ostrova-yap": {
    src: "/assets/cutaway/collection/stone-cover.webp",
    alt: "Два каменных диска раи разного размера, с отверстиями в центре",
    caption: "Каменные деньги. Острова Яп, Микронезия. Снимок 2007 года",
    credit: "Scot Nelson, Wikimedia Commons",
    source: "https://commons.wikimedia.org/wiki/File:Yap_stone_money_2.jpg",
  },
};

export function socialImage(post: PostSummary) {
  return art[post.slug]?.src ?? post.ogImage ?? post.coverImage;
}

function Arrow() {
  return (
    <svg className="arr" width="24" height="24" viewBox="0 0 24 24"
      aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M4 20 20 4M4 4h16v16" />
    </svg>
  );
}

function Photo({ post, miniature = false }: { post: PostSummary; miniature?: boolean }) {
  const item = art[post.slug];
  const srcSet = !item && /-\d+\.webp$/.test(post.coverImage) ? coverSrcSet(post.coverImage) : undefined;
  const img = (
    <img className={miniature ? undefined : "cover-photo"}
      src={item?.src ?? post.coverImage} alt={miniature ? "" : item?.alt ?? ""}
      srcSet={srcSet} sizes={srcSet ? (miniature ? "(min-width: 1600px) 320px, 20vw" : "(min-width: 1230px) 1130px, 92vw") : undefined}
      width={item?.caption ? 1128 : post.coverWidth ?? 1600}
      height={item?.caption ? 752 : post.coverHeight ?? 900}
      loading={miniature ? "lazy" : "eager"} decoding="async" />
  );
  if (miniature) return img;
  if (item?.caption) {
    return (
      <figure className="article-plate">
        {img}
        <figcaption className="art-caption">
          <span>{item.caption}</span>
          <span>
            <a target="_blank" rel="noopener" href={item.source}>{item.credit}</a>
            {" · "}<a target="_blank" rel="noopener" href="https://creativecommons.org/publicdomain/zero/1.0/">CC0</a>
          </span>
        </figcaption>
      </figure>
    );
  }
  if (item || !post.coverCredit) return img;
  return (
    <figure>
      {img}
      <figcaption className="art-caption">
        <span>{post.coverSourceUrl ? <a href={post.coverSourceUrl} target="_blank" rel="noopener">{post.coverCredit}</a> : post.coverCredit}</span>
        {post.coverLicenseUrl && <a href={post.coverLicenseUrl} target="_blank" rel="noopener">Лицензия</a>}
        {post.coverModificationNote && <span>{post.coverModificationNote}</span>}
      </figcaption>
    </figure>
  );
}

export function JournalIndex({ posts }: { posts: PostSummary[] }) {
  const categories = ["Все", ...new Set(posts.map((p) => p.category))];
  return (
    <section className="wrap pad catalog" id="money-history">
      <div className="crumb"><a href="/">Главная</a> / Журнал</div>
      <div className="heading"><h1>Статьи</h1><a className="line" href="/gajdy">Гайды<Arrow /></a></div>
      <label className="search">Поиск<input type="search" id="query" placeholder="Например, кассовый разрыв" /></label>
      <div className="filters"><div className="switch" role="group" aria-label="Рубрика">
        {categories.map((name, i) => <button key={name} type="button" aria-pressed={i === 0}>{name}</button>)}
      </div></div>
      <div className="rows">
        {posts.map((post) => (
          <a key={post.slug} href={`/blog/${post.slug}/`} className="post" data-cat={post.category}
            data-search={[post.description, ...post.tags].join(" ")}>
            <Photo post={post} miniature />
            <div><h3>{post.title}</h3><small>{post.category}</small></div>
            <Arrow />
          </a>
        ))}
      </div>
      <p id="empty" hidden role="status">Ничего не найдено. Попробуйте другую тему.</p>
    </section>
  );
}

export function JournalPost({ post }: { post: BlogPostPayload }) {
  const canonical = post.canonicalUrl ?? `https://maxima-consulting.ru/blog/${post.slug}/`;
  const share = `https://t.me/share/url?url=${encodeURIComponent(canonical)}&text=${encodeURIComponent(post.title)}`;
  const toc = post.toc?.filter((heading) => post.bodyHtml?.includes(`id="${heading.id}"`)) ?? [];
  return (
    <article className="wrap pad article">
      <div className="crumb"><a href="/">Главная</a> / <a href="/blog/">Статьи</a></div>
      <h1>{post.title}</h1>
      <p className="meta">{post.author} · <time dateTime={post.date}>{post.date}</time> · {post.readingTimeMinutes} мин чтения · {post.category}</p>
      <Photo post={post} />
      <div className="text">
        {toc.length >= 3 && (
          <details className="journal-toc">
            <summary>Содержание<i className="plus" aria-hidden="true" /></summary>
            <div className="answer">
              {toc.map((heading, i) => (
                <a key={i} href={`#${heading.id}`} data-level={heading.level}>{heading.text}</a>
              ))}
            </div>
          </details>
        )}
        <div className="journal-body" dangerouslySetInnerHTML={{ __html: post.bodyHtml ?? "" }} />
        <div className="article-tools">
          <span>Поделиться:</span><a href={share} target="_blank" rel="noopener noreferrer">Telegram</a>
          <button type="button" data-copy-link={canonical} data-copy-label="Скопировать ссылку" aria-live="polite">Скопировать ссылку</button>
          <input readOnly hidden aria-label="Ссылка на статью" value={canonical} />
        </div>
        <div className="actions">
          <a className="line" href="/blog/">Все статьи<Arrow /></a>
          <a className="line" href="/gajdy">Гайды<Arrow /></a>
        </div>
      </div>
    </article>
  );
}
