"""Collect Commons plates for local review. Run with Python 3 on Windows."""
import base64
import hashlib
import html
import json
import re
import subprocess
import sys
import time
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import quote, unquote, urlencode, urljoin, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1] / "assets" / "plates-candidates"
API = "https://commons.wikimedia.org/w/api.php"
AGENT = "AtelierFloraCurator/1.1 (https://github.com/hector-0208/bouquet-studio) Python-urllib"
HOSTS = {"commons.wikimedia.org", "upload.wikimedia.org", "thumb.wikimedia.org"}
THUMB_WIDTH = 1280
MAX_IMAGE_BYTES = 30_000_000
GROUPS = {
    "rose-classic": ("Classic rose", [
        'Redouté Rosa alba', 'Redouté Rosa indica', 'Redouté Rosa moschata',
        '"Les Roses" Redouté Rosa']),
    "rose-garden": ("Garden rose", [
        'Redouté Rosa centifolia', 'Redouté Rosa damascena', 'Redouté Rosa gallica',
        '"Les Roses" Redouté Rosa']),
    "tulip": ("Tulip", [
        'Redouté Tulipa', 'Holtzbecker Tulipa', '"Gottorfer Codex" tulip',
        '"Les Liliacées" Tulipa']),
    "babys-breath": ("Baby’s breath", [
        '"Gypsophila paniculata" "Flora Batava"', '"Gypsophila paniculata" Thomé',
        '"Gypsophila paniculata" illustration', 'intitle:"Gypsophila paniculata" drawing']),
    "eucalyptus": ("Eucalyptus", [
        '"Eucalyptus cinerea" "Forest Flora"', '"Eucalyptus pulverulenta" "Forest Flora"',
        '"Eucalyptus cinerea" botanical magazine', '"Eucalyptus pulverulenta" botanical magazine',
        '"Eucalyptus cinerea" illustration', '"Eucalyptus pulverulenta" illustration']),
}
CATEGORIES = {
    "rose-classic": ["Les Roses (Redouté)", "Les Roses by Pierre-Joseph Redouté"],
    "rose-garden": ["Les Roses (Redouté)", "Les Roses by Pierre-Joseph Redouté"],
    "tulip": ["Les Liliacées", "Gottorfer Codex"],
    "babys-breath": ["Gypsophila paniculata - botanical illustrations", "Flora Batava"],
    "eucalyptus": ["Eucalyptus cinerea - botanical illustrations", "Eucalyptus pulverulenta - botanical illustrations",
                   "Forest Flora of New South Wales", "The Forest Flora of New South Wales"],
}
TITLE_HINT = {
    "rose-classic": r"ros[ae]",
    "rose-garden": r"ros[ae]",
    "tulip": r"tulip",
    "babys-breath": r"gypsophila|paniculata",
    "eucalyptus": r"cinerea|pulverulenta",
}
BACKOFF = (3, 6, 12, 20)
IMAGE_INFO = dict(prop="imageinfo", iiprop="url|size|extmetadata", iiurlwidth=THUMB_WIDTH,
                  iiextmetadatalanguage="en")
DENIED = re.compile(r"raw[\W_]*pixel|cc[\W_]*by|creativecommons\.org/licenses/by|"
                    r"creative commons attribution|attribution[\W_]*share[\W_]*alike", re.I)
ALLOWED = re.compile(r"public domain|pd-old(?:-[a-z0-9]+)*|cc0(?: 1\.0(?: universal)?)?", re.I)


def plain(value):
    return " ".join(html.unescape(re.sub(r"<[^>]*>", " ", value)).split())


def permitted(meta):
    fields = {k: v.get("value", "") for k, v in meta.items() if isinstance(v, dict)}
    rights = " ".join(str(v) for k, v in fields.items()
                      if k.lower().startswith(("license", "usage", "artist", "credit", "attribution", "copyright")))
    return (bool(ALLOWED.fullmatch(plain(fields.get("LicenseShortName", ""))))
            and not DENIED.search(html.unescape(rights))
            and not DENIED.search(plain(rights)))


def wikimedia_url(value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError("Missing Wikimedia URL")
    raw = html.unescape(value.strip())
    if raw.startswith("/"):
        raw = urljoin(API, raw)
    parts = urlsplit(raw)
    if (parts.scheme != "https" or parts.hostname not in HOSTS
            or parts.username is not None or parts.port not in (None, 443)):
        raise ValueError(f"Unexpected Wikimedia URL origin: {parts.scheme}://{parts.hostname}")
    return parts._replace(path=quote(parts.path, safe="/%:,@!$&'()*+;=-"), fragment="").geturl()


class BusyError(RuntimeError):
    pass


def fetch(url, limit):
    url = wikimedia_url(url)
    with urlopen(Request(url, headers={"User-Agent": AGENT}), timeout=35) as response:
        wikimedia_url(response.geturl())
        data = response.read(limit + 1)
        if len(data) > limit:
            raise ValueError("File exceeds download limit")
        return data


def retry_after(headers):
    value = (headers or {}).get("Retry-After", "").strip()
    if value.isdigit():
        return int(value)
    try:
        return max(0, parsedate_to_datetime(value).timestamp() - time.time())
    except (ValueError, TypeError, OverflowError):
        return 0


def request(url, limit, *, api=False):
    time.sleep(1.75 if api else 2.5)
    for attempt in range(len(BACKOFF) + 1):
        try:
            data = fetch(url, limit)
            if not api:
                return data
            payload = json.loads(data)
            if "error" not in payload:
                return payload.get("query", {}), payload.get("continue")
            error = payload["error"]
            message = f"{error.get('code', '')}: {error.get('info', '')}"
            if re.search(r"too busy|maxlag|ratelimited|search.*busy", message, re.I):
                raise BusyError(message)
            raise RuntimeError(message)
        except (BusyError, HTTPError) as error:
            minimum_wait = 0
            if isinstance(error, HTTPError):
                with error:
                    if error.code == 429:
                        # Wikimedia sometimes puts the size rejection in the HTTP reason alone.
                        if "w.wiki/ghai" in str(error.reason).lower() or b"w.wiki/ghai" in error.read(65536).lower():
                            print(f"Skipping rejected thumbnail size (w.wiki/GHai): {url}", file=sys.stderr)
                            raise
                        minimum_wait = retry_after(error.headers)
                    elif not 500 <= error.code < 600:
                        raise
            if attempt == len(BACKOFF):
                if minimum_wait:
                    time.sleep(minimum_wait)
                raise
            delay = max(BACKOFF[attempt], minimum_wait)
            print(f"  {error} — retrying in {delay:g}s", flush=True)
            time.sleep(delay)


def api_query(**params):
    params.update(action="query", format="json", formatversion=2, maxlag=5)
    return request(API + "?" + urlencode(params), 12_000_000, api=True)


def search(query):
    result, _ = api_query(generator="search", gsrsearch=query, gsrnamespace=6,
                          gsrlimit=30, **IMAGE_INFO)
    return result.get("pages", [])


def category_batches(group, category, excluded):
    # Follow volume subcategories one level deep, bounding work on large collections.
    queue = [category]
    for current in queue:
        continuation = {}
        for _ in range(10):
            result, continuation = api_query(list="categorymembers", cmtitle=current,
                                             cmtype="file|subcat", cmlimit=500, **continuation)
            ids = []
            for member in result.get("categorymembers", []):
                title = member["title"]
                if member["ns"] == 14:
                    if current == category and len(queue) < 16 and title not in queue:
                        queue.append(title)
                elif member["pageid"] not in excluded and re.search(TITLE_HINT[group], title, re.I):
                    ids.append(str(member["pageid"]))
            for start in range(0, len(ids), 30):
                pages, _ = api_query(pageids="|".join(ids[start:start + 30]), **IMAGE_INFO)
                yield pages.get("pages", [])
            if not continuation:
                break


def sources(group, queries, excluded):
    for query in [*queries, *("Category:" + name for name in CATEGORIES.get(group, []))]:
        print(f"{group} · {query}", flush=True)
        try:
            if query.startswith("Category:"):
                for pages in category_batches(group, query, excluded):
                    yield query, pages
            else:
                yield query, search(query)
        except (RuntimeError, ValueError, HTTPError, TimeoutError, ConnectionError) as error:
            print(f"Warning: skipping {query} — {error}", file=sys.stderr)


def candidate(group, page, query):
    info = (page.get("imageinfo") or [{}])[0]
    meta = info.get("extmetadata", {})
    if not permitted(meta) or not 1000 <= max(info["width"], info["height"]):
        return
    title = page["title"].removeprefix("File:")
    if not title.lower().endswith((".jpg", ".jpeg", ".png", ".tif", ".tiff")):
        return

    def field(key):
        return plain(str(meta.get(key, {}).get("value", "")))

    artist, credit = field("Artist"), field("Credit")
    context = " ".join([title, artist, credit, field("ImageDescription"), field("ObjectName")]).lower()
    if DENIED.search(context):
        return
    if group.startswith("rose"):
        if not re.search(r"redout[ée]", context) or not re.search(r"\bros[ae]", context):
            return
        preferred = "alba|indica|moschata|blanche" if group == "rose-classic" else "centifolia|damascena|gallica|prolifera"
    elif group == "tulip":
        if not re.search(r"tulip", context) or not re.search(r"redout[ée]|holtzbecker|gottorf", context):
            return
        preferred = "gesneriana|suaveolens|sylvestris"
    else:
        species = r"gypsophila\s+paniculata" if group == "babys-breath" else r"eucalyptus\s+(cinerea|pulverulenta)"
        if not re.search(species, context.replace("_", " ")):
            return
        if not re.search(r"illustration|engraving|drawing|watercolou?r|lithograph|botanical magazine|"
                         r"flora batava|forest flora|thom[eé]|botanical plate", context):
            return
        preferred = "flora batava|forest flora|botanical magazine|thom[eé]"
    score = 5 * bool(re.search(preferred, context)) + 2 * (info["height"] > info["width"])
    score += bool(re.search(r"white|blush|pale|alba|blanc", context))
    score -= 4 * bool(re.search(r"collage|montage|frontispiece|title page", context))
    years = re.findall(r"\b(?:1[5-9]\d{2}|20\d{2})\b", field("DateTimeOriginal"))
    return {
        "species": group, "page_id": page["pageid"], "title": title,
        "page": wikimedia_url(info["descriptionurl"]), "artist": artist or "Artist unrecorded",
        "credit": credit, "year": "–".join(dict.fromkeys(years[:2])) or "Undated",
        "license": field("LicenseShortName"), "query": query,
        "imageinfo": info, "score": score,
    }


# Decode the entire raster, measure the paper at its edges and cap large originals.
# Data travels through stdin, never through the PowerShell command string.
DECODER = r"""
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$stream = [IO.MemoryStream]::new()
[Console]::OpenStandardInput().CopyTo($stream)
$stream.Position = 0
$image = [Drawing.Image]::FromStream($stream, $false, $true)
if ([long]$image.Width * $image.Height -gt 80000000) { throw 'Excessive pixel count' }
$scale = [Math]::Min(1.0, 2500.0 / [Math]::Max($image.Width, $image.Height))
$w = [int]($image.Width * $scale)
$h = [int]($image.Height * $scale)
$bitmap = [Drawing.Bitmap]::new($w, $h)
$graphics = [Drawing.Graphics]::FromImage($bitmap)
$graphics.Clear([Drawing.Color]::White)
$graphics.InterpolationMode = 'HighQualityBicubic'
$graphics.DrawImage($image, 0, 0, $w, $h)
$graphics.Dispose()
$light = 0
foreach ($i in 1..19) {
    $x = [int]($w * $i / 20)
    $y = [int]($h * $i / 20)
    foreach ($pixel in @($bitmap.GetPixel($x, 2), $bitmap.GetPixel($x, $h-3),
                         $bitmap.GetPixel(2, $y), $bitmap.GetPixel($w-3, $y))) {
        if ($pixel.GetBrightness() -gt 0.65) { $light++ }
    }
}
$format = $image.RawFormat.Guid
$ext = 'jpg'
if ($format -eq [Drawing.Imaging.ImageFormat]::Png.Guid) { $ext = 'png' }
$data = ''
if ($scale -lt 1 -or $format -notin @([Drawing.Imaging.ImageFormat]::Jpeg.Guid, [Drawing.Imaging.ImageFormat]::Png.Guid)) {
    $output = [IO.MemoryStream]::new()
    $bitmap.Save($output, [Drawing.Imaging.ImageFormat]::Png)
    $ext = 'png'
    $data = [Convert]::ToBase64String($output.ToArray())
}
@{width=$w; height=$h; light=$light; ext=$ext; data=$data} | ConvertTo-Json -Compress
"""


def decode(data):
    result = subprocess.run(["powershell.exe", "-NoProfile", "-NonInteractive", "-Command", DECODER],
                            input=data, capture_output=True, timeout=60)
    if result.returncode:
        raise ValueError(result.stderr.decode(errors="replace")[:250])
    details = json.loads(result.stdout)
    converted = details.pop("data")
    return details, base64.b64decode(converted) if converted else data


def image_sources(info):
    # A thumbnail_unscaled URL can be the original with different tracking parameters.
    original_path = unquote(urlsplit(info.get("url", "")).path)
    if info.get("thumburl"):
        try:
            thumbnail = wikimedia_url(info["thumburl"])
        except ValueError as error:
            print(f"Skipping thumbnail: {error}", file=sys.stderr)
        else:
            path = unquote(urlsplit(thumbnail).path)
            width = re.search(r"(?:^|-)(\d+)px-", path.rsplit("/", 1)[-1])
            if (path != original_path and not path.lower().endswith((".tif", ".tiff"))
                    and (not width or int(width[1]) == THUMB_WIDTH)
                    and info.get("thumbwidth", THUMB_WIDTH) == THUMB_WIDTH):
                yield thumbnail, info.get("thumbsize")

    if (0 < info.get("width", 0) <= THUMB_WIDTH
            and original_path.lower().endswith((".jpg", ".jpeg", ".png"))):
        yield wikimedia_url(info["url"]), info.get("size")


def download(item):
    info = item["imageinfo"]
    # Recover a completed file if the previous run stopped before saving its manifest.
    stem = f"{item['species']}-{item['page_id']}"
    for extension in ("jpg", "png"):
        local = ROOT / item["species"] / f"{stem}.{extension}"
        if local.is_file():
            data = local.read_bytes()
            details, _ = decode(data)
            if (details.pop("ext") != extension or not 1000 <= max(details["width"], details["height"]) <= 2500
                    or details["light"] < 48):
                raise ValueError("Existing file needs manual review")
            item.update(details, filename=local.name, downloaded_from=None,
                        sha256=hashlib.sha256(data).hexdigest())
            return data
    for url, size in image_sources(info):
        if size and int(size) > MAX_IMAGE_BYTES:
            continue
        try:
            data = request(url, MAX_IMAGE_BYTES)
            break
        except HTTPError as error:
            if error.code not in (400, 404, 410):
                raise
    else:
        raise ValueError("No eligible 1280px thumbnail or small JPEG/PNG original")
    details, data = decode(data)
    if max(details["width"], details["height"]) < 1000 or details["light"] < 48:
        return
    name = f"{stem}.{details.pop('ext')}"
    item.update(details, filename=name, downloaded_from=url, sha256=hashlib.sha256(data).hexdigest())
    return data


SHEET = """<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Atelier Flora · Plate review</title>
<style>
:root{--paper:#F6F3EC;--tray:#EFECE4;--ink:#1F241F;--muted:#5C6158;--line:#D8D3C8;--accent:#B85D43;--green:#3E5641}
body{margin:0 auto;max-width:1600px;padding:0 4vw 5rem;background:var(--paper);color:var(--ink);font:15px/1.5 "DM Sans",sans-serif}
header{position:sticky;top:0;display:flex;flex-wrap:wrap;align-items:center;gap:1rem;background:var(--paper);border-bottom:1px solid var(--line);padding:1rem 0}
h1,h2,h3{font:500 2rem/1.15 "Cormorant Garamond",Georgia,serif;margin:0}
h1{margin-right:auto}h2{margin:2rem 0 1rem;font-style:italic}h3{font-size:1.4rem;margin:1rem 0 .5rem}
section{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:1.2rem}
article{border:1px solid var(--line);padding:1rem;overflow-wrap:anywhere;display:flex;flex-direction:column}
article:has(:checked){outline:2px solid var(--green)}
img{width:100%;height:360px;object-fit:contain;background:var(--tray);display:block}
code,small{font:13px/1.6 "JetBrains Mono",monospace;color:var(--muted)}
a{color:var(--green)}p{margin:.5rem 0 1rem}span{border:1px solid var(--line);padding:.2rem .45rem;color:var(--green)}
footer{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:.5rem;flex-wrap:wrap}
label,button{cursor:pointer}input{accent-color:var(--green)}button{background:var(--green);color:var(--paper);font:inherit;border:0;padding:.65rem 1rem}
textarea{width:100%;height:7rem}button:focus-visible{outline:3px solid var(--accent)}
</style>
<header><h1>Atelier Flora · Plate review</h1><output aria-live="polite">0 selected</output>
<button disabled>Copy Keep List</button><textarea aria-label="Selected filenames" hidden readonly></textarea></header>
"""
CONTROLS = """
<script>
const button = document.querySelector('button');
const statusLine = document.querySelector('output');
const fallback = document.querySelector('textarea');
function selected() {
  return Array.from(document.querySelectorAll('input:checked'), box => box.value);
}
function update() {
  const count = selected().length;
  button.disabled = count === 0;
  statusLine.textContent = count + ' selected';
  fallback.hidden = true;
}
document.addEventListener('change', update);
window.addEventListener('pageshow', update);
button.addEventListener('click', async () => {
  const list = selected().join('\\n');
  try {
    await navigator.clipboard.writeText(list);
    statusLine.textContent = 'Filenames copied';
  } catch {
    fallback.hidden = false;
    fallback.value = list;
    fallback.select();
    statusLine.textContent = 'Press Ctrl+C to copy';
  }
});
</script></html>
"""


def review(items):
    parts = [SHEET]
    for group, (label, _) in GROUPS.items():
        matches = [item for item in items if item["species"] == group]
        parts.append(f"<h2>{label} · {len(matches)}</h2><section>")
        for item in matches:
            safe = {key: html.escape(str(value)) for key, value in item.items() if key != "imageinfo"}
            name = safe["filename"]
            parts.append(f"""<article>
<a href="{group}/{name}" target="_blank" rel="noopener"><img src="{group}/{name}" alt="{safe['title']}"></a>
<h3>{safe['title']}</h3><code>{name}</code><small>{item['width']} × {item['height']} px</small>
<p>{safe['artist']} · {safe['year']}<br><a href="{safe['page']}" target="_blank" rel="noopener">Wikimedia Commons</a></p>
<footer><span>{safe['license']}</span><label><input type="checkbox" value="{name}"> Mark to Keep</label></footer>
</article>""")
        parts.append("</section>")
    return "\n".join(parts) + CONTROLS


def verify(items):
    for item in items:
        if not permitted(item["imageinfo"]["extmetadata"]) or DENIED.search(json.dumps(item)):
            raise ValueError("Rejected provenance for " + item["filename"])
        data = (ROOT / item["species"] / item["filename"]).read_bytes()
        details, _ = decode(data)
        if (hashlib.sha256(data).hexdigest() != item["sha256"]
                or any(details[key] != item[key] for key in ("width", "height"))
                or not 1000 <= max(details["width"], details["height"]) <= 2500):
            raise ValueError("Invalid local image " + item["filename"])


def save(items):
    for name, content in (("candidates.json", json.dumps(items, ensure_ascii=False, indent=2)),
                          ("review.html", review(items))):
        path = ROOT / name
        temporary = path.with_suffix(path.suffix + ".part")
        temporary.write_text(content, encoding="utf-8")
        temporary.replace(path)


def main():
    manifest = ROOT / "candidates.json"
    items = json.loads(manifest.read_text(encoding="utf-8")) if manifest.exists() else []
    items = [item for item in items if (ROOT / item["species"] / item["filename"]).is_file()]
    verify(items)
    saved_ids = {item["page_id"] for item in items}
    hashes = {item["sha256"] for item in items}
    for group in GROUPS:
        (ROOT / group).mkdir(parents=True, exist_ok=True)
    save(items)
    for group, (_, queries) in GROUPS.items():
        count = sum(item["species"] == group for item in items)
        if count >= 4:
            print(f"{group}: {count} plates already saved")
            continue
        checked = saved_ids.copy()
        for query, pages in sources(group, queries, checked):
            pool = []
            for page in pages:
                if page.get("pageid") is None or page["pageid"] in checked:
                    continue
                checked.add(page["pageid"])
                try:
                    item = candidate(group, page, query)
                except (ValueError, KeyError) as error:
                    print("Warning: skipping incomplete entry", page["pageid"], error)
                    continue
                if item and not DENIED.search(json.dumps(item)):
                    pool.append(item)
            for item in sorted(pool, key=lambda record: -record["score"]):
                try:
                    data = download(item)
                except (HTTPError, TimeoutError, ConnectionError, ValueError, subprocess.TimeoutExpired) as error:
                    print("Skipping", item["title"], error)
                    continue
                if not data or item["sha256"] in hashes:
                    continue
                path = ROOT / group / item["filename"]
                if path.exists() and path.read_bytes() != data:
                    print("Preserving existing file:", path)
                    continue
                if not path.exists():
                    with path.open("xb") as output:
                        output.write(data)
                items.append(item)
                saved_ids.add(item["page_id"])
                hashes.add(item["sha256"])
                save(items)
                count += 1
                if count == 4:
                    break
            if count >= 4:
                break
        print(f"{group}: {count} plates" + (" (below target)" if count < 3 else ""))
    save(items)
    verify(json.loads(manifest.read_text(encoding="utf-8")))
    print(f"Verified {len(items)} plates. Open {(ROOT / 'review.html').as_uri()}")
    return 0 if all(sum(i["species"] == group for i in items) >= 3 for group in GROUPS) else 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (URLError, TimeoutError, ConnectionError) as error:
        sys.exit(f"Commons request failed: {error}. Run again to resume.")
