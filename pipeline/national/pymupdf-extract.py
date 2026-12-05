"""Independent PDF text fallback. Optional local runtime dependency: PyMuPDF."""
import json
import sys

import pymupdf

with pymupdf.open(sys.argv[1]) as document:
    if document.page_count > 500:
        raise ValueError(f"PDF exceeds 500 pages ({document.page_count})")
    result = {
        "title": (document.metadata or {}).get("title") or "",
        "pages": [
            {"page": index + 1, "text": page.get_text("text")}
            for index, page in enumerate(document)
        ],
    }
    print(json.dumps(result, ensure_ascii=True))
