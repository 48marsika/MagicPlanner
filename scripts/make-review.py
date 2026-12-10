"""Generate the isolated, synthetic QA page from the current real app entrypoint."""
from __future__ import annotations

import argparse
import re
from pathlib import Path
from urllib.parse import urlsplit


SCRIPT = re.compile(r"<script\b(?P<attrs>[^>]*)>(?P<body>[\s\S]*?)</script\s*>", re.I)
SRC = re.compile(r"\bsrc\s*=\s*(['\"])(.*?)\1", re.I)


def build_review(html: str) -> str:
    build = re.search(r'data-planner-build\s*=\s*[\'\"](\d+)[\'\"]', html, re.I)
    if not build:
        raise ValueError("The source has no canonical planner build marker.")
    if re.search(r'\breview-seed\.js\b', html):
        raise ValueError("Use production index.html as the source, not a review page.")

    def scripts(match: re.Match[str]) -> str:
        source = SRC.search(match["attrs"])
        if source:
            path = urlsplit(source[2]).path
            if Path(path).name == "cloud.js":
                return "<!-- Cloud authentication is excluded from this synthetic page. -->"
            if urlsplit(source[2]).scheme or source[2].startswith("//"):
                raise ValueError("Review app scripts must be local assets.")
        elif "serviceWorker" in match["body"] and re.search(r"\.register\s*\(", match["body"]):
            if re.search(r"\b(?:initPlanner|initialize)[A-Za-z]*\s*\(", match["body"]):
                raise ValueError("Service worker registration must be separate from app boot.")
            return "<!-- Service worker registration is excluded from this synthetic page. -->"
        return match[0]

    review = SCRIPT.sub(scripts, html)
    marker = '<meta name="planner-review" content="synthetic-isolated-v1">\n<meta name="robots" content="noindex,nofollow">\n'
    review = re.sub(r"</head\s*>", marker + "</head>", review, count=1, flags=re.I)
    entry = (
        f'<script src="./review-seed.js?planner-build={build[1]}"></script>\n'
        '<script data-review-guard>\n'
        "if(window.PlannerReviewIsolation?.ready!==true){document.write('<plaintext>Не удалось включить безопасный режим примеров. Приложение не запущено.');}\n"
        '</script>\n'
    )
    first = SCRIPT.search(review)
    if not first:
        raise ValueError("The source has no app scripts.")
    review = review[:first.start()] + entry + review[first.start():]
    review = re.sub(r"<title>[\s\S]*?</title>", "<title>Режим примеров · MagicPlanner</title>", review, count=1, flags=re.I)

    def auth_input(match: re.Match[str]) -> str:
        tag = match[0]
        if re.search(r'\bid\s*=\s*([\'\"])authEmail\1', tag, re.I):
            tag = re.sub(r'\bvalue\s*=\s*([\'\"])[\s\S]*?\1', 'value=""', tag, flags=re.I)
        return tag

    review = re.sub(r"<input\b[^>]*>", auth_input, review, flags=re.I)
    review = "\n".join(line.rstrip() for line in review.splitlines()) + "\n"
    return "<!-- GENERATED SYNTHETIC REVIEW: run make-review.py after the release build bump. -->\n" + review


def main() -> None:
    repo = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=repo / "index.html")
    parser.add_argument("--output", type=Path, default=repo / "review.html")
    args = parser.parse_args()
    result = build_review(args.source.read_text(encoding="utf-8-sig"))
    args.output.write_text(result, encoding="utf-8", newline="\n")
    print(f"Generated {args.output}")


if __name__ == "__main__":
    main()
