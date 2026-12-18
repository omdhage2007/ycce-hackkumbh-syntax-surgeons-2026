#!/usr/bin/env python3
"""Download the two normalized pseudobulk Replogle 2022 Figshare files.

Run from the repository root:
    python3 scripts/download_data.py

Only Python's standard library is required. Downloads are streamed and checked
against the Figshare API's published MD5 and byte counts before being kept.
"""

from __future__ import annotations

import hashlib
import json
import shutil
import sys
import urllib.error
import urllib.request
from pathlib import Path


ARTICLE_ID = 20029387
ARTICLE_API = f"https://api.figshare.com/v2/articles/{ARTICLE_ID}"
OUTPUT_DIR = Path(__file__).resolve().parents[1] / "data" / "replogle_2022"
EXPECTED_FILES = {
    "K562_essential_normalized_bulk_01.h5ad": {
        "id": 35780870,
        "size": 79_766_954,
        "md5": "30496767641cd2e660ee6ecb5baee132",
    },
    "rpe1_normalized_bulk_01.h5ad": {
        "id": 35775512,
        "size": 95_350_546,
        "md5": "6f1e7d6a09e2f869759e3c4526b7f171",
    },
}


def md5_file(path: Path) -> str:
    digest = hashlib.md5()
    with path.open("rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def get_article() -> dict:
    request = urllib.request.Request(ARTICLE_API, headers={"User-Agent": "CellScope-ML-Core/1.0"})
    with urllib.request.urlopen(request, timeout=30) as response:
        return json.load(response)


def download(url: str, destination: Path) -> None:
    partial = destination.with_suffix(destination.suffix + ".part")
    request = urllib.request.Request(url, headers={"User-Agent": "CellScope-ML-Core/1.0"})
    with urllib.request.urlopen(request, timeout=60) as response, partial.open("wb") as output:
        shutil.copyfileobj(response, output, length=1024 * 1024)
    partial.replace(destination)


def main() -> int:
    try:
        article = get_article()
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError) as exc:
        print(f"Figshare metadata request failed: {exc}", file=sys.stderr)
        print(f"Check network access, then rerun: python3 scripts/download_data.py", file=sys.stderr)
        return 2

    files = {item["name"]: item for item in article.get("files", [])}
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    for name, expected in EXPECTED_FILES.items():
        metadata = files.get(name)
        if metadata is None:
            raise RuntimeError(f"Figshare article {ARTICLE_ID} no longer lists {name}.")
        published_md5 = (metadata.get("computed_md5") or metadata.get("supplied_md5") or "").lower()
        if metadata["id"] != expected["id"] or published_md5 != expected["md5"]:
            raise RuntimeError(
                f"Figshare metadata changed for {name}; expected file id/md5 "
                f"{expected['id']}/{expected['md5']}, got {metadata['id']}/{published_md5}."
            )

        destination = OUTPUT_DIR / name
        if destination.exists() and destination.stat().st_size == expected["size"] and md5_file(destination) == expected["md5"]:
            print(f"Verified existing file: {destination}")
            continue
        if destination.exists():
            destination.unlink()
        print(f"Downloading {name} ({expected['size'] / 1_000_000:.1f} MB)")
        download(metadata["download_url"], destination)
        actual_size = destination.stat().st_size
        actual_md5 = md5_file(destination)
        if actual_size != expected["size"] or actual_md5 != expected["md5"]:
            destination.unlink(missing_ok=True)
            raise RuntimeError(
                f"Integrity check failed for {name}: size={actual_size}, md5={actual_md5}."
            )
        print(f"Verified {destination} (md5 {actual_md5})")

    print(f"\nDatasets ready in {OUTPUT_DIR}")
    print("Next: python3 -m pip install -r scripts/ml_core_requirements.txt")
    print("Then: python3 scripts/run_ml_core.py")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
