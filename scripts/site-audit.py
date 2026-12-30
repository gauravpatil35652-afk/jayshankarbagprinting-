from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit
import sys

ROOT = Path(__file__).resolve().parents[1]
pages = sorted(ROOT.glob("*.html"))
errors = []

class AuditParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.ids = set()
        self.duplicates = set()
        self.refs = []
        self.anchors = []
        self.has_viewport = False

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        element_id = attrs.get("id")
        if element_id:
            if element_id in self.ids:
                self.duplicates.add(element_id)
            self.ids.add(element_id)
        if tag == "meta" and attrs.get("name", "").lower() == "viewport":
            self.has_viewport = True
        if tag == "base":  # 404.html: the site folder on GitHub Pages, not a file
            return
        for key in ("src", "href"):
            value = attrs.get(key)
            if not value:
                continue
            parsed = urlsplit(value)
            if parsed.scheme or parsed.netloc:
                continue
            if parsed.path:
                self.refs.append(parsed.path)
            if key == "href" and parsed.fragment and not parsed.path:
                self.anchors.append(parsed.fragment)

if not pages:
    errors.append("No HTML pages found.")

for page in pages:
    parser = AuditParser()
    parser.feed(page.read_text(encoding="utf-8"))
    if not parser.has_viewport:
        errors.append(f"{page.name}: missing viewport meta")
    for item in sorted(parser.duplicates):
        errors.append(f"{page.name}: duplicate id '{item}'")
    for ref in parser.refs:
        if not (page.parent / ref).resolve().exists():
            errors.append(f"{page.name}: missing local asset '{ref}'")
    for anchor in parser.anchors:
        if anchor not in parser.ids:
            errors.append(f"{page.name}: broken in-page link '#{anchor}'")

if errors:
    print("\n".join(errors))
    sys.exit(1)

print(f"Site audit passed: {len(pages)} HTML pages, local assets and anchors checked.")
