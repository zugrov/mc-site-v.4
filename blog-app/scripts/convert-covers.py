#!/usr/bin/env python3
"""Конвертация обложек блога в WebP (quality 80) с вариантами ширины 400/800/1600.

Исходные JPEG-обложки удаляются, в content/blog/*.mdx обновляются пути
coverImage/ogImage на главный WebP-файл ("<base>-<ширина>.webp") и добавляются
intrinsic-размеры обложки (coverWidth/coverHeight) — для width/height без CLS.

Запуск:
    python3 blog-app/scripts/convert-covers.py [--dry-run]
"""
import re
import sys
from pathlib import Path

from PIL import Image

REPO_ROOT = Path(__file__).resolve().parents[2]
CONTENT_DIR = REPO_ROOT / "content" / "blog"
IMAGES_DIR = REPO_ROOT / "public" / "images" / "blog"

QUALITY = 80
MAX_WIDTH = 1600
VARIANT_WIDTHS = (400, 800, 1200)

FRONTMATTER_FIELD_RE = re.compile(
    r'^(\s*)(coverImage|ogImage):\s*["\']?(?P<path>[^"\'\n]+?)["\']?\s*$',
    re.M,
)
SIZE_FIELD_RE = re.compile(
    r'^(\s*)(coverWidth|coverHeight):\s*\d+\s*$', re.M
)
CONVERTED_NAME_RE = re.compile(r"^(?P<base>.+)-(?P<width>\d+)\.webp$")

# Одинаковые по содержимому файлы-дубликаты: оставляем один, имя приводим к WebP.
DUPLICATE_GROUP = ("case-cover.webp", "nds-2026-cover.webp", "uchet-cover.webp")
DUPLICATE_KEEP = "case-cover.webp"
# Файл с расширением .webp, внутри которого лежит JPEG.
MISNAMED_DUPLICATE = "author-maxim.webp"


def target_widths(src_width: int) -> list[int]:
    """Ширины вариантов: 400/800 + главная (не больше исходника и MAX_WIDTH)."""
    master = min(MAX_WIDTH, src_width)
    widths = [w for w in VARIANT_WIDTHS if w < master]
    widths.append(master)
    return sorted(set(widths))


def save_webp(image: Image.Image, width: int, path: Path) -> int:
    variant = (
        image
        if image.width == width
        else image.resize(
            (width, max(1, round(image.height * width / image.width))), Image.LANCZOS
        )
    )
    variant.save(path, "WEBP", quality=QUALITY, method=6)
    return path.stat().st_size


def convert_cover(src: Path, base: str) -> dict[int, int]:
    """Конвертирует обложку в набор WebP-вариантов. Возвращает {ширина: размер}."""
    sizes: dict[int, int] = {}
    with Image.open(src) as image:
        image = image.convert("RGB")
        for width in target_widths(image.width):
            sizes[width] = save_webp(image, width, IMAGES_DIR / f"{base}-{width}.webp")
    return sizes


def frontmatter_paths(raw: str) -> list[str]:
    return [m.group("path").strip() for m in FRONTMATTER_FIELD_RE.finditer(raw)]


def update_frontmatter(raw: str, new_path: str, width: int, height: int) -> str:
    """Прописывает путь и размеры обложки в фронтматтер поста."""
    text = FRONTMATTER_FIELD_RE.sub(
        lambda m: f'{m.group(1)}{m.group(2)}: "{new_path}"', raw
    )
    text = SIZE_FIELD_RE.sub("", text)
    lines = text.splitlines()
    insert_at = next(
        (i for i, line in enumerate(lines) if line.startswith("coverImage:")), None
    )
    if insert_at is None:
        return text
    lines.insert(insert_at + 1, f'coverWidth: {width}')
    lines.insert(insert_at + 2, f'coverHeight: {height}')
    return "\n".join(lines) + ("\n" if text.endswith("\n") else "")


def main() -> int:
    dry_run = "--dry-run" in sys.argv
    if not IMAGES_DIR.is_dir():
        print("Нет каталога обложек:", IMAGES_DIR)
        return 1

    before = sum(p.stat().st_size for p in IMAGES_DIR.iterdir() if p.is_file())
    changed_posts = 0
    converted = 0

    for mdx in sorted(CONTENT_DIR.glob("*.mdx")):
        raw = mdx.read_text(encoding="utf-8")
        paths = frontmatter_paths(raw)
        if not paths:
            continue
        src = None
        for rel in paths:
            candidate = IMAGES_DIR / Path(rel).name
            if candidate.is_file():
                src = candidate
                break
        if src is None:
            print(f"!! нет файла обложки: {paths[0]} ({mdx.name})")
            continue

        match = CONVERTED_NAME_RE.match(src.name)
        if match:
            base = match.group("base")
            with Image.open(src) as image:
                master_w, master_h = image.width, image.height
            new_path = f"/blog/images/blog/{src.name}"
            if not dry_run:
                # Дорисовываем варианты, которых ещё нет (400/800/1200).
                with Image.open(src) as image:
                    rgb = image.convert("RGB")
                    for width in target_widths(master_w):
                        variant = IMAGES_DIR / f"{base}-{width}.webp"
                        if not variant.is_file():
                            save_webp(rgb, width, variant)
                            print(f"добавлен вариант {variant.name}")
        else:
            base = src.stem
            if dry_run:
                print(f"[dry-run] {src.name} -> {base}-*.webp")
                continue
            sizes = convert_cover(src, base)
            master = max(sizes)
            with Image.open(IMAGES_DIR / f"{base}-{master}.webp") as image:
                master_w, master_h = image.width, image.height
            new_path = f"/blog/images/blog/{base}-{master}.webp"
            for old in IMAGES_DIR.glob(f"{base}.*"):
                if old.name != f"{base}-{master}.webp" and old.is_file():
                    old.unlink()
            converted += 1
            print(f"{src.name} -> {base}-*.webp ({len(sizes)} варианта, {sum(sizes.values()) // 1024} КБ)")

        if dry_run:
            continue
        updated = update_frontmatter(raw, new_path, master_w, master_h)
        if updated != raw:
            mdx.write_text(updated, encoding="utf-8")
            changed_posts += 1

    if not dry_run:
        keep = IMAGES_DIR / DUPLICATE_KEEP
        if keep.is_file():
            with Image.open(keep) as image:
                image.convert("RGB").save(keep, "WEBP", quality=QUALITY, method=6)
        for name in DUPLICATE_GROUP:
            path = IMAGES_DIR / name
            if name != DUPLICATE_KEEP and path.is_file():
                path.unlink()
        misnamed = IMAGES_DIR / MISNAMED_DUPLICATE
        if misnamed.is_file():
            misnamed.unlink()

    after = sum(p.stat().st_size for p in IMAGES_DIR.iterdir() if p.is_file())
    print(f"Обложек сконвертировано: {converted}, постов обновлено: {changed_posts}")
    print(f"Каталог обложек: {before // 1024} КБ -> {after // 1024} КБ")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
