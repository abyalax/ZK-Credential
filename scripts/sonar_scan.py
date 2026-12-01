
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUTPUT = ROOT / "sonar-report.json"
LOG_OUTPUT = ROOT / "sonar-report.log"

EXCLUDED_DIRS = [
    "node_modules",
    ".git",
    ".venv",
    "dist",
    "build",
    "coverage",
    ".next",
    ".turbo",
]


def main() -> int:
    command = [
        "uvx",
        "exolot",
        "analyze",
        "--format",
        "json",
        "--exit-zero",
        "--workspace",
        str(ROOT),
    ]

    for directory in EXCLUDED_DIRS:
        command.extend(["--exclude", f"**/{directory}/**"])

    command.append(str(ROOT))

    print(f"Scanning: {ROOT}")
    print("Starting Exolot...\n")

    result = subprocess.run(
        command,
        cwd=ROOT,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )

    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        return result.returncode

    try:
        issues = json.loads(result.stdout or "[]")
    except json.JSONDecodeError as error:
        print(f"Invalid JSON output: {error}", file=sys.stderr)
        print(result.stderr, file=sys.stderr)
        return 2

    OUTPUT.write_text(
        json.dumps(issues, indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    report: list[str] = []

    def log(message: str = "") -> None:
        print(message)
        report.append(message)

    log(f"Scanning: {ROOT}")
    log(f"Total issues: {len(issues)}")
    log("=" * 100)

    for index, issue in enumerate(issues, start=1):
        path = issue.get("path", "Unknown")
        line = issue.get("line", "-")
        column = issue.get("column", "-")
        end_line = issue.get("endLine", "-")
        end_column = issue.get("endColumn", "-")
        rule = issue.get("rule", "Unknown")
        severity = issue.get("severity", "Unknown").upper()
        message = issue.get("message", "No message")

        log(f"\n[{index}/{len(issues)}] {severity} | {rule}")
        log(f"  File     : {path}:{line}:{column}")
        log(f"  Location : {line}:{column} - {end_line}:{end_column}")
        log(f"  Message  : {message}")

    log("\n" + "=" * 100)
    log(f"Total issues: {len(issues)}")
    log(f"JSON Report: {OUTPUT}")
    log(f"Log Report : {LOG_OUTPUT}")

    LOG_OUTPUT.write_text(
        "\n".join(report) + "\n",
        encoding="utf-8",
    )

    return 0


if __name__ == "__main__":
    sys.exit(main())
