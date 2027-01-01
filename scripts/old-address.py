"""Builds what the old, long address shows: every page sends the visitor to the same page on the short address.

Usage: python scripts/old-address.py OUTPUT_FOLDER
Pictures and the PDF stay, because links and previews that were shared earlier use them.
"""
from pathlib import Path
import shutil
import sys

ROOT = Path(__file__).resolve().parents[1]
NEW = "https://jayshankarbags.github.io/"
OLD_PATH = "/jayshankarbagprinting-/"
VERIFY = '<meta name="google-site-verification" content="Cgg8CgBidY7Ip2kAEsKlUSqcNNQ4E4N1Jn8Vfn5JHmU">\n'

PAGE = """<!doctype html>
<html lang="mr">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Jay Shankar Bag Printing</title>
<meta name="referrer" content="origin">
{extra}<link rel="canonical" href="{url}">
<script>
(function () {{
  var to = {to}, hash = location.hash.slice(1), data = {{}}, some = false;
  try {{
    if (!localStorage.getItem("jsbp-moved")) {{
      ["owner", "lang", "look", "me", "cart", "my-orders", "pending-order", "local-orders", "designs"].forEach(function (name) {{
        var value = localStorage.getItem("jsbp-" + name);
        if (value === null) return;
        data[name] = value;
        // phones refuse very long addresses
        if (encodeURIComponent(JSON.stringify(data)).length > 500000) delete data[name]; else some = true;
      }});
      localStorage.setItem("jsbp-moved", "1");
    }}
  }} catch (error) {{}}
  location.replace(to + location.search + (some ? "#moved=" + encodeURIComponent(JSON.stringify(data)) + (hash ? "&h=" + hash : "") : hash ? "#" + hash : ""));
}})();
</script>
<noscript><meta http-equiv="refresh" content="0;url={url}"></noscript>
</head>
<body><p><a href="{url}">Jay Shankar Bag Printing: {short}</a></p></body>
</html>
"""


def build(out):
    out.mkdir(parents=True, exist_ok=True)
    short = NEW.split("//")[1].rstrip("/")
    for page in sorted(ROOT.glob("*.html")):
        home = page.name == "index.html"
        url = NEW if home else NEW + page.name
        to, extra = f'"{url}"', VERIFY if home else ""
        if page.name == "404.html":
            url, extra = NEW, '<meta name="robots" content="noindex">\n'
            to = f'"{NEW}" + location.pathname.replace("{OLD_PATH}", "").replace(/^\\/+/, "")'
        (out / page.name).write_text(PAGE.format(extra=extra, url=url, to=to, short=short), encoding="utf-8")
    for pattern in ("*.jpg", "*.png", "*.webp", "*.svg", "*.pdf"):
        for file in ROOT.glob(pattern):
            shutil.copy2(file, out / file.name)
    shutil.copytree(ROOT / "images", out / "images", dirs_exist_ok=True)


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    build(Path(sys.argv[1]))
