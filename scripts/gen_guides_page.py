#!/usr/bin/env python3
"""Генерация хаба /gajdy — каталог PDF и HTML-гайдов.

Также обновляет технические мета-теги страниц гайдов (guides/<slug>/index.html):
description, canonical, Open Graph, JSON-LD (Article + BreadcrumbList) и подключение
локальных шрифтов вместо fonts.googleapis.com.

Запуск: python3 scripts/gen_guides_page.py
"""
import html
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

from guides_catalog import (
    GUIDE_AUTHOR,
    GUIDES_HUB,
    guide_seo,
    guide_url,
    load_guides,
)
from pro_css import load_diag_css
from publish_common import REVEAL_BOOT_SCRIPT, YANDEX_METRIKA, open_graph_meta
from service_landing_common import (
    BRAND_INNER,
    EXTRA_CSS,
    HUB_PRO_THEME_CSS,
    SITE_HOME,
    footer_html,
    json_ld_script,
)
from site_nav import nav_guides_hub_desktop, nav_guides_hub_mobile

I = {
    "aur": '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 7h10v10"/><path d="M7 17 17 7"/></svg>',
    "men": '<svg class="icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h16"/><path d="M4 12h16"/><path d="M4 19h16"/></svg>',
    "x": '<svg class="icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
    "chr": '<svg class="icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m9 18 6-6-6-6"/></svg>',
}

BLOG_HREF = "/blog/"

# Локальные шрифты вместо fonts.googleapis.com (решение владельца 16.12.2026).
FONTS_CSS_HREF = "/assets/fonts.css?v=20261216"
FONT_PRELOADS: dict[str, tuple[str, ...]] = {
    "Inter": (
        "/assets/fonts/inter-normal-100-900-cyrillic.woff2",
        "/assets/fonts/inter-normal-100-900-latin.woff2",
    ),
    "Manrope": (
        "/assets/fonts/manrope-normal-200-800-cyrillic.woff2",
        "/assets/fonts/manrope-normal-200-800-latin.woff2",
    ),
    "JetBrains Mono": (
        "/assets/fonts/jetbrains-mono-normal-100-800-cyrillic.woff2",
        "/assets/fonts/jetbrains-mono-normal-100-800-latin.woff2",
    ),
}

# Маркеры управляемых блоков в <head> страниц гайдов.
SEO_BLOCK_START = "<!-- guides:seo -->"
SEO_BLOCK_END = "<!-- /guides:seo -->"
FONTS_BLOCK_START = "<!-- guides:fonts -->"
FONTS_BLOCK_END = "<!-- /guides:fonts -->"

GOOGLE_FONTS_LINK_RE = re.compile(r"<link[^>]*fonts\.googleapis\.com[^>]*>")
GOOGLE_FONTS_PRECONNECT_RE = re.compile(
    r"<link[^>]*fonts\.(?:googleapis|gstatic)\.com[^>]*>"
)
GOOGLE_FONTS_IMPORT_RE = re.compile(
    r"@import\s+url\([^)]*fonts\.googleapis\.com[^)]*\)\s*;?"
)

GUIDES_CSS = """
.guides-section { padding: 0 0 80px; }
.guides-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 14px; margin-top: 28px; }
.guide-card {
  border: 1px solid var(--line);
  border-radius: 12px;
  padding: 22px 20px;
  background: #111313;
  display: flex;
  flex-direction: column;
  min-height: 220px;
}
.guide-card h2 { margin: 10px 0 8px; font-size: 20px; font-family: 'Manrope', Arial, sans-serif; letter-spacing: -.03em; }
.guide-card p { flex: 1; margin: 0; font-size: 14px; line-height: 1.5; color: #a8aea6; }
.guide-card__meta { margin-top: 12px; font-family: 'JetBrains Mono', ui-monospace, monospace; font-size: 10px; color: #7a8279; letter-spacing: .06em; text-transform: uppercase; }
.guide-badges { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 4px; }
.guide-badge {
  display: inline-flex;
  align-items: center;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: .08em;
  text-transform: uppercase;
  border: 1px solid rgba(13, 148, 136, .45);
  color: var(--accent-light);
}
.guide-badge--pdf { border-color: rgba(215, 243, 107, .35); color: #d7f36b; }
.guide-actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); }
.guides-empty {
  margin-top: 28px;
  padding: 28px 24px;
  border: 1px dashed rgba(238, 234, 225, .2);
  border-radius: 12px;
  color: #a8aea6;
  font-size: 15px;
  line-height: 1.55;
  max-width: 640px;
}
.guides-empty a { color: var(--accent-light); font-weight: 600; }
.guides-note { margin-top: 40px; font-size: 13px; color: #7a8279; max-width: 560px; line-height: 1.5; }
.guides-cta { margin-top: 48px; padding: 24px; border: 1px solid rgba(13, 148, 136, .35); border-radius: 14px; background: rgba(13, 148, 136, .06); }
.guides-cta h2 { margin: 0 0 8px; font-size: 22px; }
.guides-cta p { margin: 0 0 16px; color: #a8aea6; font-size: 14px; }
"""

CSS = load_diag_css(
    ROOT / "maxima-financial-diagnostics-pro/client/src/index.css",
    EXTRA_CSS + GUIDES_CSS,
)

BASE_JS = """
(function () {
  var header = document.querySelector(".site-header");
  var menuBtn = document.getElementById("menuToggle");
  if (menuBtn && header) {
    menuBtn.addEventListener("click", function () {
      var open = header.classList.toggle("site-header--open");
      menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
      menuBtn.innerHTML = open ? __MENU_CLOSE__ : __MENU_OPEN__;
    });
  }
  document.querySelectorAll(".mobile-nav a").forEach(function (el) {
    el.addEventListener("click", function () { header.classList.remove("site-header--open"); });
  });
  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var canReveal = !reduced && "IntersectionObserver" in window;
  if (canReveal) document.documentElement.classList.add("js-reveal");
  document.querySelectorAll(".reveal").forEach(function (node) {
    if (!canReveal) { node.classList.add("is-visible"); return; }
    new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add("is-visible"); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.12 }).observe(node);
  });
})();
"""


def js_str(s: str) -> str:
    return '"' + s.replace("\\", "\\\\").replace('"', '\\"') + '"'


BASE_JS = BASE_JS.replace("__MENU_OPEN__", js_str(I["men"])).replace("__MENU_CLOSE__", js_str(I["x"]))


def guide_card(g: dict) -> str:
    title = html.escape(str(g.get("title", "")))
    desc = html.escape(str(g.get("description", "")))
    updated = g.get("updated")
    meta = f"Обновлено: {html.escape(str(updated))}" if updated else ""
    badges: list[str] = []
    actions: list[str] = []
    if g.get("pdf"):
        badges.append('<span class="guide-badge guide-badge--pdf">PDF</span>')
        pdf_url = html.escape(str(g["pdf"]))
        actions.append(
            f'<a class="button button--small button--outline" href="{pdf_url}" '
            f'target="_blank" rel="noopener">Скачать PDF {I["aur"]}</a>'
        )
    if g.get("html"):
        html_label = html.escape(str(g.get("htmlLabel", "HTML")))
        html_cta = html.escape(str(g.get("htmlCta", "Читать онлайн")))
        badges.append(f'<span class="guide-badge">{html_label}</span>')
        html_url = html.escape(str(g["html"]))
        actions.append(
            f'<a class="button button--small button--lime" href="{html_url}">{html_cta} {I["aur"]}</a>'
        )
    badge_html = '<div class="guide-badges">' + "".join(badges) + "</div>" if badges else ""
    actions_html = '<div class="guide-actions">' + "".join(actions) + "</div>" if actions else ""
    meta_html = f'<div class="guide-card__meta">{meta}</div>' if meta else ""
    return (
        f'<article class="guide-card reveal">'
        f'<span class="section-index">гайд</span>{badge_html}'
        f"<h2>{title}</h2><p>{desc}</p>{meta_html}{actions_html}</article>"
    )


def guides_list_html() -> str:
    guides = load_guides()
    published = [g for g in guides if g.get("title")]
    if not published:
        return (
            '<p class="guides-empty">Здесь будут практические гайды в формате '
            '<strong>PDF</strong> и/или <strong>HTML</strong> — чек-листы и разборы для собственников. '
            f'Пока можно читать <a href="{BLOG_HREF}">статьи в блоге</a>.</p>'
        )
    cards = "".join(guide_card(g) for g in published)
    return f'<div class="guides-grid">{cards}</div>'


def header_block() -> str:
    return f"""
    <header class="site-header" id="siteHeader">
      <div class="container header-inner">
        <a class="brand" href="{SITE_HOME}">{BRAND_INNER}</a>
        <nav class="desktop-nav" aria-label="Основная навигация">
          {nav_guides_hub_desktop()}
        </nav>
        <div class="header-actions">
          <a class="header-phone" href="tel:+79808488480">+7 980 848-84-80</a>
          <a class="button button--small button--outline" href="{SITE_HOME}#contact">Записаться на разбор {I["aur"]}</a>
          <button class="menu-toggle" id="menuToggle" type="button" aria-label="Открыть меню" aria-expanded="false">{I["men"]}</button>
        </div>
      </div>
      <nav class="mobile-nav" aria-label="Мобильная навигация">
        {nav_guides_hub_mobile(I["chr"])}
        <a class="button button--lime" href="{SITE_HOME}#contact">Записаться на разбор {I["aur"]}</a>
      </nav>
    </header>
"""


def render() -> str:
    url = f"{SITE_HOME}gajdy"
    schema = [
        {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            "name": "Гайды maxima consulting",
            "description": "Практические материалы для собственников: PDF и HTML-гайды по финансам и налогам.",
            "url": url,
        },
        {
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            "itemListElement": [
                {"@type": "ListItem", "position": 1, "name": "Главная", "item": SITE_HOME},
                {"@type": "ListItem", "position": 2, "name": "Гайды", "item": url},
            ],
        },
    ]
    return f"""<!DOCTYPE html>
<html lang="ru">
<head>
  <meta charset="UTF-8" />
  {REVEAL_BOOT_SCRIPT}
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <link rel="canonical" href="{url}" />
  <title>Гайды для собственников бизнеса — maxima consulting</title>
  <meta name="description" content="Практические гайды в PDF и HTML: чек-листы и разборы по управленческому учёту, налогам и деньгам в бизнесе МСБ." />
  <meta property="og:title" content="Гайды для собственников бизнеса — maxima consulting" />
  <meta property="og:description" content="Практические гайды в PDF и HTML: чек-листы и разборы по управленческому учёту, налогам и деньгам в бизнесе МСБ." />
  <meta property="og:type" content="website" />
{open_graph_meta(url)}
  {fonts_link(["Manrope", "JetBrains Mono"])}
  <style>.container {{ width: 100%; max-width: 1280px; margin-inline: auto; padding-inline: 40px; }}
{CSS}
{HUB_PRO_THEME_CSS}
  </style>
{json_ld_script(schema)}
{YANDEX_METRIKA}
</head>
<body>
  <div class="site-shell">
{header_block()}
    <main>
      <section class="hero section-grid hub-hero">
        <div class="container hub-hero-grid">
          <div class="hero-copy reveal">
            <nav class="breadcrumbs" aria-label="Хлебные крошки"><a href="{SITE_HOME}">Главная</a> → <span>Гайды</span></nav>
            <div class="eyebrow"><span class="eyebrow-dot"></span> Материалы для скачивания и чтения</div>
            <h1>Гайды для <em>собственников</em></h1>
            <p class="hero-lead">Чек-листы и разборы в удобном формате: скачайте PDF или читайте в браузере. Без воды — только то, что можно применить в учёте и решениях.</p>
          </div>
        </div>
      </section>
      <section class="section guides-section">
        <div class="container reveal">
          <span class="section-index">каталог</span>
          <h2>Все <em>гайды</em></h2>
          {guides_list_html()}
          <aside class="guides-cta">
            <h2>Нужен разбор под вашу компанию?</h2>
            <p>30 минут, без обязательств — обсудим ситуацию и подскажем, с чего начать.</p>
            <a class="button button--lime" href="{SITE_HOME}#contact">Записаться на разбор {I["aur"]}</a>
          </aside>
        </div>
      </section>
    </main>
{footer_html("gajdy_s1")}
  </div>
  <script>{BASE_JS}</script>
</body>
</html>
"""


def fonts_link(families: list[str]) -> str:
    """Локальный stylesheet шрифтов + preload ключевых woff2 (только нужных семейств)."""
    lines = [f'<link rel="stylesheet" href="{FONTS_CSS_HREF}" />']
    for family in families:
        for src in FONT_PRELOADS.get(family, ()):
            lines.append(
                f'<link rel="preload" href="{src}" as="font" type="font/woff2" crossorigin />'
            )
    return "\n".join(lines)


def _drop_tag_lines(text: str, pattern: re.Pattern[str]) -> str:
    """Убирает тег: отдельной строкой — вместе со строкой, иначе — только сам тег."""
    text = re.sub(r"^[ \t]*" + pattern.pattern + r"[ \t]*\r?\n", "", text, flags=re.M)
    return pattern.sub("", text)


def _strip_managed_head(page_html: str) -> str:
    """Убирает управляемые генератором блоки и теги из <head> страницы гайда."""
    text = re.sub(
        re.escape(SEO_BLOCK_START) + ".*?" + re.escape(SEO_BLOCK_END) + r"[ \t]*\r?\n?",
        "",
        page_html,
        flags=re.S,
    )
    text = re.sub(
        re.escape(FONTS_BLOCK_START) + ".*?" + re.escape(FONTS_BLOCK_END) + r"[ \t]*\r?\n?",
        "",
        text,
        flags=re.S,
    )
    text = _drop_tag_lines(text, re.compile(r'<meta\s+name="description"[^>]*>'))
    text = _drop_tag_lines(text, re.compile(r'<link\s+rel="canonical"[^>]*>'))
    text = _drop_tag_lines(
        text, re.compile(r'<meta\s+property="og:(?:title|description|type|url|locale)"[^>]*>')
    )
    text = re.sub(
        r'<script\s+type="application/ld\+json">.*?</script>[ \t]*\r?\n?',
        "",
        text,
        flags=re.S,
    )
    text = _drop_tag_lines(text, GOOGLE_FONTS_LINK_RE)
    text = _drop_tag_lines(text, GOOGLE_FONTS_PRECONNECT_RE)
    text = _drop_tag_lines(text, GOOGLE_FONTS_IMPORT_RE)
    return text


def guide_seo_block(slug: str, seo: dict[str, str]) -> str:
    """description, canonical, Open Graph и JSON-LD (Article + BreadcrumbList)."""
    url = guide_url(slug)
    description = seo["description"]
    headline = seo["headline"]
    article = {
        "@type": "Article",
        "headline": headline,
        "description": description,
        "url": url,
        "mainEntityOfPage": {"@type": "WebPage", "@id": url},
        "datePublished": seo["datePublished"],
        "dateModified": seo["dateModified"],
        "inLanguage": "ru",
        "articleSection": "Гайды",
        "author": GUIDE_AUTHOR,
        "publisher": GUIDE_AUTHOR,
        "isPartOf": {
            "@type": "Blog",
            "name": "Гайды maxima consulting",
            "url": GUIDES_HUB,
        },
    }
    breadcrumb = {
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "Главная", "item": SITE_HOME},
            {"@type": "ListItem", "position": 2, "name": "Гайды", "item": GUIDES_HUB},
            {"@type": "ListItem", "position": 3, "name": headline, "item": url},
        ],
    }
    graph = {"@context": "https://schema.org", "@graph": [article, breadcrumb]}
    lines = [
        SEO_BLOCK_START,
        f'<meta name="description" content="{html.escape(description, quote=True)}" />',
        f'<link rel="canonical" href="{url}" />',
        '<meta property="og:type" content="article" />',
        f'<meta property="og:title" content="{html.escape(headline, quote=True)}" />',
        f'<meta property="og:description" content="{html.escape(description, quote=True)}" />',
        "\n".join(line.strip() for line in open_graph_meta(url).strip().splitlines()),
        json_ld_script([graph]),
        SEO_BLOCK_END,
    ]
    return "\n".join(lines)


def guide_fonts_block(page_html: str) -> str:
    """Блок локальных шрифтов — только для семейств, которые страница реально использует."""
    families = [
        family
        for family in FONT_PRELOADS
        if re.search(
            r"font-family:\s*['\"]?" + family + r"\b", page_html
        )
        or f"family={family}" in page_html
    ]
    if not families:
        return ""
    return "\n".join([FONTS_BLOCK_START, fonts_link(families), FONTS_BLOCK_END])


def patch_guide_page(path: Path, slug: str, seo: dict[str, str]) -> bool:
    """Обновляет <head> страницы гайда. True, если файл изменился."""
    original = path.read_text(encoding="utf-8")
    text = _strip_managed_head(original)
    payload = guide_seo_block(slug, seo)
    fonts = guide_fonts_block(original)
    if fonts:
        payload = payload + "\n" + fonts
    if "</title>" in text:
        text = text.replace("</title>", "</title>\n" + payload, 1)
    elif "<head>" in text:
        text = text.replace("<head>", "<head>\n" + payload, 1)
    else:
        text = payload + text
    head, sep, body = text.partition("</head>")
    head = re.sub(r"[ \t]+\n", "\n", head)
    head = re.sub(r"\n{3,}", "\n\n", head)
    text = head + sep + body
    if text == original:
        return False
    path.write_text(text, encoding="utf-8")
    return True


def patch_guide_pages() -> list[str]:
    """Обновляет мета-теги и шрифты на всех страницах гайдов."""
    updated: list[str] = []
    for guide in load_guides():
        slug = str(guide.get("slug", ""))
        seo = guide_seo(slug)
        page = ROOT / "guides" / slug / "index.html"
        if not slug or seo is None or not page.is_file():
            continue
        if patch_guide_page(page, slug, seo):
            updated.append(slug)
    return updated


def main() -> None:
    out = ROOT / "gajdy.html"
    out.write_text(render(), encoding="utf-8")
    print("OK", out.name)
    updated = patch_guide_pages()
    print(f"OK guides/{len(updated)} pages updated: {', '.join(updated) if updated else '-'}")


if __name__ == "__main__":
    main()
