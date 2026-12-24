"""Preserve the historical server command while using the installed CLI."""
from pathlib import Path
import sys
from proof_atlas.cli import main

if __name__ == "__main__":
    sys.argv[1:1] = ["serve", str(Path(__file__).resolve().parent / "public")]
    main()
