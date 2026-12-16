import type { PostSummary } from "../shared/blog-types";

const SITE_HOME = "https://maxima-consulting.ru/";
const BLOG_URL = `${SITE_HOME}blog/`;
const ORGANIZATION = {
  "@type": "Organization",
  "name": "maxima consulting",
  "url": SITE_HOME,
};

export function indexHead(): string {
  const title = "Статьи — maxima consulting";
  const description =
    "Статьи о НДС, управленческом учёте и финансах для собственников МСБ.";
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "name": title,
        "description": description,
        "url": BLOG_URL,
        "inLanguage": "ru",
        "isPartOf": { "@type": "WebSite", "name": "maxima consulting", "url": SITE_HOME },
        "publisher": ORGANIZATION,
      },
      {
        "@type": "Blog",
        "name": "Статьи maxima consulting",
        "description": description,
        "url": BLOG_URL,
        "inLanguage": "ru",
        "publisher": ORGANIZATION,
      },
      {
        "@type": "BreadcrumbList",
        "itemListElement": [
          { "@type": "ListItem", "position": 1, "name": "Главная", "item": SITE_HOME },
          { "@type": "ListItem", "position": 2, "name": "Статьи", "item": BLOG_URL },
        ],
      },
    ],
  };
  return `
  <title>${title}</title>
  <meta name="description" content="${description}" />
  <link rel="canonical" href="${BLOG_URL}" />
  <meta property="og:type" content="website" />
  <meta property="og:title" content="${title}" />
  <meta property="og:description" content="${description}" />
  <meta property="og:url" content="${BLOG_URL}" />
  <meta property="og:image" content="${SITE_HOME}assets/og-image.png" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
`;
}

export function postHead(post: PostSummary): string {
  const canonical =
    post.canonicalUrl ?? `${BLOG_URL}${post.slug}/`;
  const ogImage = post.ogImage ?? post.coverImage;
  // SITE_HOME оканчивается на «/», а путь к картинке начинается с «/» —
  // в og:image попадал двойной слеш (https://maxima-consulting.ru//blog/...).
  const imageUrl = ogImage.startsWith("http")
    ? ogImage
    : `${SITE_HOME.replace(/\/+$/, "")}/${ogImage.replace(/^\/+/, "")}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "headline": post.title,
    "description": post.description,
    "datePublished": post.date,
    "dateModified": post.updatedAt,
    "author": { "@type": "Person", name: post.author },
    "image": imageUrl,
    "mainEntityOfPage": canonical,
    "publisher": ORGANIZATION,
    "inLanguage": "ru",
  };
  return `
  <title>${escapeHtml(post.title)} — maxima consulting</title>
  <meta name="description" content="${escapeAttr(post.description)}" />
  <link rel="canonical" href="${escapeAttr(canonical)}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${escapeAttr(post.title)}" />
  <meta property="og:description" content="${escapeAttr(post.description)}" />
  <meta property="og:url" content="${escapeAttr(canonical)}" />
  <meta property="og:image" content="${escapeAttr(imageUrl)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
`;
}

function escapeHtml(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escapeAttr(s: string) {
  return escapeHtml(s).replace(/"/g, "&quot;");
}
