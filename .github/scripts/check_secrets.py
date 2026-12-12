#!/usr/bin/env python3
"""Fail CI for strongly identifiable secrets in tracked text and repository history.

This is a supplemental scanner, not a replacement for GitHub secret scanning.
Never emit matching contents or secret values to CI logs.
"""
from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PATTERNS = [
    re.compile(r"\b(?:sb_secret_[A-Za-z0-9]{16,}|ghp_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk_live_[A-Za-z0-9]{16,})\b"),
    re.compile(r'(?i)(?:SUPABASE_SERVICE_ROLE_KEY|SUPABASE_SECRET_KEY|OPENAI_API_KEY|POSTGRES_PASSWORD)\s*[:=]\s*["\x27]?(?!example|placeholder|your_|process\.env|\$\{|<)[A-Za-z0-9./_+\-=]{16,}'),
]


def git(*args: str) -> bytes:
    return subprocess.run(
        ["git", *args], cwd=ROOT, check=True,
        capture_output=True,
    ).stdout


def looks_sensitive(line: str) -> bool:
    # Única excepción: contraseña ficticia e inservible del servicio postgres
    # desechable utilizado por CI. Se compara TODA la línea para no permitir
    # ignorar un secreto real por mencionar "fixture" en su entorno.
    if re.fullmatch(r"\s*POSTGRES_PASSWORD:\s*fixture-local-sin-secretos\s*", line):
        return False
    return any(pattern.search(line) for pattern in PATTERNS)


def main() -> int:
    violations: list[str] = []
    tracked = git("ls-files", "-z").split(b"\0")
    for raw in tracked:
        if not raw:
            continue
        name = raw.decode("utf-8", "replace")
        base = Path(name).name
        if base == ".env" or (base.startswith(".env.") and not base.endswith(".example")):
            violations.append(f"Archivo de entorno rastreado: {name}")
            continue
        file = ROOT / name
        if not file.is_file() or file.stat().st_size > 2_000_000:
            continue
        content = file.read_bytes()
        if b"\0" in content:
            continue
        for lineno, line in enumerate(content.decode("utf-8", "replace").splitlines(), 1):
            if looks_sensitive(line):
                violations.append(f"Posible secreto en archivo {name}, línea {lineno}")

    # Detecta secretos que hubieran sido borrados de la rama actual,
    # sin mostrar ni registrar su valor.
    history = git("log", "--all", "--format=commit:%H", "--patch", "--no-ext-diff")
    commit = "desconocido"
    for line in history.decode("utf-8", "replace").splitlines():
        if line.startswith("commit:"):
            commit = line.removeprefix("commit:")[:12]
        elif line.startswith("+") and not line.startswith("+++"):
            if looks_sensitive(line[1:]):
                violations.append(f"Posible secreto introducido en commit {commit}")

    if violations:
        print(f"FALLÓ el escaneo: {len(violations)} hallazgos (sin mostrar valores).")
        for item in sorted(set(violations))[:40]:
            print(item)
        return 1

    print("PASS: ningún patrón de secreto conocido en archivos rastreados o diffs históricos.")
    print("Nota: este escaneo no cubre todos los formatos de secretos.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
