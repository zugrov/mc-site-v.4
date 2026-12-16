"""Каталог гайдов: content/guides/catalog.json + SEO-метаданные страниц гайдов."""
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parents[1]
CATALOG_PATH = ROOT / "content" / "guides" / "catalog.json"

SITE_HOME = "https://maxima-consulting.ru/"
GUIDES_HUB = f"{SITE_HOME}gajdy"
GUIDE_AUTHOR = {
    "@type": "Organization",
    "name": "maxima consulting",
    "url": SITE_HOME,
}

# SEO-метаданные страниц гайдов (guides/<slug>/index.html).
# description — 100..160 символов, уникально для каждого гайда.
# datePublished — месяц/дата, напечатанная на обложке гайда (fallback — дата каталога).
# dateModified  — дата обновления из content/guides/catalog.json.
# headline      — заголовок страницы (H1 гайда).
GUIDE_SEO: dict[str, dict[str, str]] = {
    "5-shagov-nalogovoj-bezopasnosti": {
        "headline": "5 шагов налоговой безопасности бизнеса",
        "description": (
            "Гайд для собственника: 30 проверок налоговой безопасности по документам, "
            "календарю налогов, исполнителям, контролю и официальным каналам связи."
        ),
        "datePublished": "2026-10-01",
        "dateModified": "2026-10-05",
    },
    "5-signalov-poteri-upravlyaemosti": {
        "headline": "5 сигналов, что бизнес теряет управляемость",
        "description": (
            "Пять сигналов, по которым видно, что бизнес теряет управляемость: разрозненный "
            "контроль, цифры без методики, планы без ответственных и срывы сроков."
        ),
        "datePublished": "2026-10-01",
        "dateModified": "2026-10-09",
    },
    "ausn-bez-mifov": {
        "headline": "АУСН без мифов: что сдавать и платить",
        "description": (
            "АУСН без мифов: что ИП и ООО сдают и платят на автоматизированной системе, "
            "календарь платежей и кадровых событий, контроль операций без деклараций."
        ),
        "datePublished": "2026-10-01",
        "dateModified": "2026-10-09",
    },
    "droblenie-chek-list-gruppy": {
        "headline": "Дробление: чек-лист для группы компаний",
        "description": (
            "Чек-лист из 30 признаков единого управления для группы компаний: цифровые следы, "
            "владение, инфраструктура, деньги и реальность операций, шкала риска от 0 до 30."
        ),
        "datePublished": "2026-10-01",
        "dateModified": "2026-10-10",
    },
    "kalkulyator-nds-i-pribyli": {
        "headline": "НДС, налоговый режим и прибыль бизнеса",
        "description": (
            "Онлайн-калькулятор прибыли для ООО: сравнение УСН с НДС 5% и 7%, ОСНО и УСН "
            "с вычетами, параметры 2026 года, расчёт цены и выгрузка в CSV."
        ),
        "datePublished": "2026-10-27",
        "dateModified": "2026-10-27",
    },
    "nds-i-pribyl-usn-osno": {
        "headline": "НДС и прибыль: как сравнить УСН и ОСНО без ошибок",
        "description": (
            "Сравнение УСН и ОСНО при НДС 5%, 7% и 22%: три сценария на примере выручки "
            "100, 50 и 20 млн ₽, формулы цены и чек-лист типовых ошибок расчёта."
        ),
        "datePublished": "2026-10-27",
        "dateModified": "2026-10-27",
    },
    "regionalnye-lgoty-usn": {
        "headline": "Региональные льготы на УСН для вашего бизнеса",
        "description": (
            "Как проверить право на региональную льготу по УСН, посчитать реальный эффект "
            "пониженной ставки и не потерять льготу: пошаговый чек-лист для собственника."
        ),
        "datePublished": "2026-10-09",
        "dateModified": "2026-10-09",
    },
    "upravlenchesky-uchet-s-nulya": {
        "headline": "Управленческий учёт с нуля: карта внедрения для собственника",
        "description": (
            "Гайд по внедрению управленческого учёта с нуля: отличие от бухгалтерии, "
            "минимальный набор отчётов P&L и Cash Flow, план на 8 недель и самопроверка."
        ),
        "datePublished": "2026-10-05",
        "dateModified": "2026-10-05",
    },
}


def load_guides() -> list[dict[str, Any]]:
    if not CATALOG_PATH.is_file():
        return []
    data = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
    guides = data.get("guides", [])
    if not isinstance(guides, list):
        return []
    return guides


def guide_seo(slug: str) -> dict[str, str] | None:
    """SEO-метаданные страницы гайда (None, если гайда нет в каталоге)."""
    return GUIDE_SEO.get(slug)


def guide_url(slug: str) -> str:
    """Канонический URL страницы гайда."""
    return f"{SITE_HOME}guides/{slug}/"
