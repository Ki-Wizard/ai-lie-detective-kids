"""Check a complete demo catalog before giving the same file to both clients."""

import sys
from pathlib import Path

from app.catalog import REVIEWED_SIZE, RoundCatalog


def main() -> None:
    """Validate a delivery file and report the catalog error to the author."""
    paths = sys.argv[1:]
    if len(paths) != 1:
        usage = "Usage: python -m app.check_release <rounds.json>"
        raise SystemExit(usage)
    path = Path(paths[0])
    try:
        _ = RoundCatalog.load(path, reviewed=True)
    except (OSError, ValueError) as error:
        raise SystemExit(str(error)) from error
    _ = sys.stdout.write(f"{path.name}: {REVIEWED_SIZE} rounds passed catalog validation\n")


if __name__ == "__main__":
    main()
