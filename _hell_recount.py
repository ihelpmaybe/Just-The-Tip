import re
from pathlib import Path

root = Path(__file__).resolve().parent
secret_re = re.compile(
    r"ghp_[A-Za-z0-9]{20,}|"
    r"BEGIN (RSA |OPENSSH |EC )?PRIVATE KEY|"
    r"mnemonic|"
    r"seed phrase|"
    r"SKILL_API|"
    r"OPENAI_API_KEY\s*=\s*['\"]?sk-",
    re.I,
)
xss_re = re.compile(r"\.innerHTML\s*=|insertAdjacentHTML|dangerouslySetInnerHTML")
bundle_re = re.compile(r"index-[A-Za-z0-9_-]{6,}\.(js|css)$")

god = []
secrets = 0
xss = 0
secret_hits = []

for f in root.rglob("*"):
    if not f.is_file():
        continue
    s = str(f).replace("\\", "/")
    if any(x in s for x in (".git", "node_modules", "coverage", ".next")):
        continue
    rel = str(f.relative_to(root)).replace("\\", "/")

    if f.suffix in (".js", ".jsx", ".ts", ".tsx", ".css"):
        if "docs/assets" in s or "dist" in s or "build" in s or bundle_re.search(f.name):
            pass
        else:
            try:
                lines = sum(1 for _ in open(f, encoding="utf-8", errors="ignore"))
            except OSError:
                lines = 0
            is_css = f.suffix == ".css"
            if (is_css and lines >= 1500) or ((not is_css) and lines >= 900):
                god.append(f"{rel}:{lines}L")

    if f.suffix in (".js", ".jsx", ".ts", ".tsx", ".html", ".css", ".md", ".json"):
        if f.stat().st_size >= 350 * 1024:
            continue
        if "docs/assets" in s or "/starters/" in s or s.endswith("/starters"):
            continue
        try:
            text = f.read_text(encoding="utf-8", errors="ignore")
        except OSError:
            continue
        found = secret_re.findall(text)
        if found:
            secrets += len(found)
            secret_hits.append(rel)
        in_src = f.suffix in (".js", ".jsx", ".ts", ".tsx", ".html") and "dist" not in s and "build" not in s
        if in_src:
            xss += len(xss_re.findall(text))

print("GOD", god)
print("secrets", secrets, secret_hits)
print("xss", xss)
print(
    "fail",
    (["GOD"] if god else [])
    + (["SECRET"] if secrets else [])
    + (["XSS"] if xss >= 3 else []),
)
