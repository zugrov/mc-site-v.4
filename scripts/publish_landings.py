#!/usr/bin/env python3
"""Сборка блога и продуктовых лендингов услуг.

index.html, financial-diagnostics.html и nds-2026.html не перезаписываются.
"""
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def main() -> int:
    blog_pkg = ROOT / "blog-app" / "package.json"
    if blog_pkg.is_file():
        print("→ blog-app build")
        subprocess.run(
            ["npm", "run", "build"],
            check=True,
            cwd=ROOT / "blog-app",
        )

    script = ROOT / "scripts" / "gen_service_landings.py"
    print(f"→ {script.name}")
    subprocess.run([sys.executable, str(script)], check=True, cwd=ROOT)

    print("Готово: блог, uslugi и продуктовые лендинги")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
