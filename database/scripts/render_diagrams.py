#!/usr/bin/env python3
"""Génère un PNG de chaque diagramme Mermaid (.mmd) via mermaid-cli.

Prérequis :
    npm install -g @mermaid-js/mermaid-cli

Usage :
    python3 database/scripts/render_diagrams.py
    python3 database/scripts/render_diagrams.py --theme redux-color --scale 3
    python3 database/scripts/render_diagrams.py --only erd_complet erd_integrations
"""

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIAGRAMS_DIR = ROOT / "diagrams"
DEFAULT_OUT = DIAGRAMS_DIR / "images"


def find_mmdc() -> list[str]:
    """Retourne la commande mmdc (globale, sinon npx)."""
    if shutil.which("mmdc"):
        return ["mmdc"]
    if shutil.which("npx"):
        return ["npx", "-y", "@mermaid-js/mermaid-cli"]
    sys.exit(
        "mermaid-cli introuvable.\n"
        "Installe-le avec : npm install -g @mermaid-js/mermaid-cli"
    )


def write_puppeteer_config(tmp_dir: Path) -> Path:
    """Chromium refuse de démarrer sans --no-sandbox dans certains contextes (WSL, CI, root)."""
    cfg = {
        "args": [
            "--no-sandbox",
            "--disable-setuid-sandbox",
            "--disable-dev-shm-usage",
        ]
    }
    path = tmp_dir / "puppeteer.json"
    path.write_text(json.dumps(cfg))
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--theme",
        default="redux-color",
        help="Thème Mermaid : redux-color (défaut), redux, redux-dark, "
        "redux-dark-color, default, forest, dark, neutral, base, neo, neo-dark",
    )
    parser.add_argument(
        "--scale",
        type=int,
        default=2,
        help="Facteur d'échelle PNG (1 = 96 dpi, 2 = 192 dpi, 3 = 288 dpi)",
    )
    parser.add_argument(
        "--background", default="white", help="Fond : white, transparent, ou '#RRGGBB'"
    )
    parser.add_argument(
        "--only",
        nargs="*",
        metavar="NAME",
        help="Ne régénérer que ces diagrammes (nom du fichier sans .mmd)",
    )
    parser.add_argument("--out-dir", default=str(DEFAULT_OUT))
    args = parser.parse_args()

    files = sorted(DIAGRAMS_DIR.glob("*.mmd"))
    if args.only:
        wanted = set(args.only)
        files = [f for f in files if f.stem in wanted]
    if not files:
        sys.exit(f"Aucun .mmd trouvé dans {DIAGRAMS_DIR}")

    out_dir = Path(args.out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    mmdc = find_mmdc()
    tmp_dir = Path(tempfile.mkdtemp(prefix="mmdc-"))
    puppeteer = write_puppeteer_config(tmp_dir)

    print(f"mermaid-cli : {' '.join(mmdc)}")
    print(f"thème       : {args.theme}")
    print(f"échelle     : {args.scale}×")
    print(f"fond        : {args.background}")
    print(f"sortie      : {out_dir}")
    print(f"diagrammes  : {len(files)}\n")

    failures = []
    for i, src in enumerate(files, 1):
        dst = out_dir / f"{src.stem}.png"
        cmd = [
            *mmdc,
            "-i",
            str(src),
            "-o",
            str(dst),
            "-t",
            args.theme,
            "-b",
            args.background,
            "-s",
            str(args.scale),
            "-p",
            str(puppeteer),
            "-q",
        ]
        print(f"[{i:>2}/{len(files)}] {src.name:<32} → {dst.name}")
        result = subprocess.run(cmd, capture_output=True, text=True)
        if result.returncode != 0:
            failures.append((src.name, (result.stderr or result.stdout).strip()))
            print("      ✗ échec")

    print()
    if failures:
        print(f"{len(failures)} échec(s) :\n")
        for name, err in failures:
            print(f"── {name} ──\n{err}\n")
        return 1

    print(f"✓ {len(files)} PNG généré(s) dans {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
