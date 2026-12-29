#!/usr/bin/env python3
"""Catalogue de polices : public/app/fonts/g/ (fichiers), public/app/fonts/noms/ (noms dessinés), LICENCES.txt et src/front/fonts-list.js.

    python3 -m venv /tmp/v && /tmp/v/bin/pip install fonttools uharfbuzz && /tmp/v/bin/python scripts/fonts/build.py

Source : le catalogue Google Fonts, dans les fichiers TTF latins publiés par Fontsource, servis sans modification.
Gardées : licence OFL ou Apache, accents français présents, dessin latin propre à la famille (pas de doublon), moins de 200 Ko.
Les téléchargements sont gardés dans le dossier CACHE (par défaut /tmp/cutova-fonts) : une relance ne retélécharge rien.
"""
import collections, concurrent.futures as cf, hashlib, json, os, re, shutil, sys, time, urllib.request
from multiprocessing import Pool
from pathlib import Path
import uharfbuzz as hb
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
OUT, CACHE = ROOT / "public/app/fonts", Path(os.environ.get("CACHE", "/tmp/cutova-fonts"))
MAX, PER = 200_000, 24
# Polices déjà dans le site : clé des fichiers -> nom au catalogue. Leur clé est dans des créations enregistrées : ne jamais la changer.
OWN = {"Schibsted": "Schibsted Grotesk", "Poppins": "Poppins", "Playfair": "Playfair Display", "Lora": "Lora", "Anton": "Anton", "Pacifico": "Pacifico", "Archivo": "Archivo", "Barlow": "Barlow Condensed", "Bebas": "Bebas Neue", "Bowlby": "Bowlby One", "Bricolage": "Bricolage Grotesque", "Caveat": "Caveat", "Cormorant": "Cormorant Garamond", "DMMono": "DM Mono", "DMSans": "DM Sans", "DMSerif": "DM Serif Display", "Fraunces": "Fraunces", "Garamond": "EB Garamond", "GreatVibes": "Great Vibes", "Instrument": "Instrument Serif", "Jost": "Jost", "Lato": "Lato", "Limelight": "Limelight", "Manrope": "Manrope", "Marcellus": "Marcellus", "Monoton": "Monoton", "Montserrat": "Montserrat", "Oswald": "Oswald", "Poiret": "Poiret One", "Shrikhand": "Shrikhand", "SourceSerif": "Source Serif 4", "SpaceGrotesk": "Space Grotesk", "Syne": "Syne", "Unbounded": "Unbounded"}
CAT = {"Sans Serif": "s", "Serif": "r", "Display": "d", "Handwriting": "h", "Monospace": "m"}
# Codes-barres, icônes, textes masqués, lettres d'école en 50 variantes, et versions d'une autre écriture dont le latin est déjà là.
# Iosevka Charon : pdf-lib ne sait pas la mettre dans un PDF.
SKIP = re.compile(r"^(Libre Barcode|Material |Redacted|Flow |Linefont|Wavefont|Yarndings|Noto |Playwrite (?!FR)|Adobe Blank|Bitcount|Bpmf|LXGW|WDXL|Chiron|Yuji Hen|IBM Plex Sans (?!Condensed)|Playpen Sans .|Iosevka Charon|Hind .|Mukta .|Tiro (?!Devanagari Hindi)|Anek (?!Latin)|.*(Guides| Charted)$)")
KEEP = {"Noto Sans", "Noto Serif", "Noto Sans Mono", "Noto Sans Display", "Noto Serif Display"}
MUST = "AaBbZz0123456789éèêëàâçùûîïôÉÀ’'!?.,:;()-%&@"
FULL = MUST + "œŒæÈÇÊ\"«»–—…€/+°•"  # tout ce qu'un document français utilise


def get(url, path):
    if path.exists():
        return path.read_bytes()
    for n in range(4):
        try:
            data = urllib.request.urlopen(url, timeout=60).read()
            path.write_bytes(data)
            return data
        except urllib.error.HTTPError as e:
            if e.code == 404:
                return None
        except OSError:
            pass
        time.sleep(1 + 2 * n)
    raise SystemExit(f"téléchargement impossible : {url}")


def catalogue():
    fs = {f["family"]: f for f in json.loads(get("https://api.fontsource.org/v1/fonts", CACHE / "fontsource.json")) if f["type"] == "google"}
    google = json.loads(get("https://fonts.google.com/metadata/fonts", CACHE / "google.json").decode().lstrip(")]}'\n"))["familyMetadataList"]
    own = {v: k for k, v in OWN.items()}
    for f in sorted(google, key=lambda f: f["popularity"]):
        n, s = f["family"], fs.get(f["family"])
        if n in own:
            yield {"n": n, "k": own[n], "c": CAT[f["category"]], "own": True}
        if n in own or not s or "latin" not in f["subsets"] or f["colorCapabilities"] or "normal" not in s["styles"]:
            continue
        if s["license"] not in ("OFL-1.1", "Apache-2.0") or SKIP.match(n) and n not in KEEP:
            continue
        reg = min(s["weights"], key=lambda w: (abs(w - 400), w))
        bold = min((w for w in s["weights"] if w > 500 and w != reg), key=lambda w: abs(w - 700), default=None)
        yield {"n": n, "id": s["id"], "c": CAT[f["category"]], "lic": s["license"], "w": [str(reg)] + ([str(bold)] if bold else []) + ([f"{reg}i"] if "italic" in s["styles"] else [])}


def fetch(o):
    if o.get("own"):
        return
    at = "https://cdn.jsdelivr.net/"
    ok = []
    for w in o["w"]:
        d = get(f"{at}fontsource/fonts/{o['id']}@latest/latin-{w.rstrip('i')}-{'italic' if w.endswith('i') else 'normal'}.ttf", CACHE / f"{o['id']}-{w}.ttf")
        if d and len(d) <= MAX:
            ok.append(w)
    o["w"] = ok if ok and not ok[0].endswith("i") and ok[0] == o["w"][0] else []
    o["copy"] = (get(f"{at}npm/@fontsource/{o['id']}/LICENSE", CACHE / f"{o['id']}.txt") or b"").decode(errors="replace")


def file_of(o):
    if o.get("own"):
        return next(OUT / f"{o['k']}-{w}.ttf" for w in ("400", "700", "800") if (OUT / f"{o['k']}-{w}.ttf").exists())
    return CACHE / f"{o['id']}-{o['w'][0]}.ttf"


def draw(o):
    """Accents présents, empreinte du dessin latin, et nom de la police en tracé (1 unité = 1/8 px, capitales de 16 px, au plus 250 × 34 px)."""
    path = file_of(o)
    f = TTFont(path)
    cm, gs, em = f.getBestCmap(), f.getGlyphSet(), f["head"].unitsPerEm
    if not o.get("own") and any(ord(c) not in cm for c in MUST):
        return None
    mark = hashlib.md5()
    for c in "Ragbdefmnopqst":
        p = DecomposingRecordingPen(gs)
        if ord(c) in cm:
            gs[cm[ord(c)]].draw(p)
        mark.update(repr([(a, [(round(x[0] * 500 / em), round(x[1] * 500 / em)) for x in b if x]) for a, b in p.value]).encode())
    font = hb.Font(hb.Face(path.read_bytes()))
    buf = hb.Buffer()
    buf.add_str(o["n"])
    buf.guess_segment_properties()
    hb.shape(font, buf)
    order, x, rec, box = f.getGlyphOrder(), 0, DecomposingRecordingPen(gs), BoundsPen(gs)
    for i, q in zip(buf.glyph_infos, buf.glyph_positions):
        for pen in (rec, box):
            gs[order[i.codepoint]].draw(TransformPen(pen, (1, 0, 0, 1, x + q.x_offset, q.y_offset)))
        x += q.x_advance
    if not box.bounds:
        return None
    cap = BoundsPen(gs)
    gs[cm[ord("H")]].draw(cap)
    x0, y0, x1, y1 = box.bounds
    s = 8 * min(16 / max(1, cap.bounds[3] - cap.bounds[1] if cap.bounds else em * .7), 250 / (x1 - x0), 34 / (y1 - y0))
    out, cur = [], (0, 0)
    pt = lambda q: (round((q[0] - x0) * s), round((y1 - q[1]) * s))
    def put(cmd, pts):
        nonlocal cur
        out.append(cmd + " ".join(f"{a - cur[0]} {b - cur[1]}" for a, b in pts).replace(" -", "-"))
        cur = pts[-1]
    for op, a in rec.value:
        if op == "moveTo":
            put("m", [pt(a[0])]); start = cur
        elif op == "lineTo":
            if pt(a[0]) != cur:
                put("l", [pt(a[0])])
        elif op == "curveTo":
            put("c", [pt(q) for q in a])
        elif op == "qCurveTo":
            a = list(a)
            if a[-1] is None:  # contour sans point sur la courbe
                a = a[:-1]; m = tuple((a[-1][j] + a[0][j]) / 2 for j in (0, 1)); put("m", [pt(m)]); start = cur; a.append(m)
            for j in range(len(a) - 1):
                end = a[j + 1] if j == len(a) - 2 else tuple((a[j][z] + a[j + 1][z]) / 2 for z in (0, 1))
                p, e = pt(a[j]), pt(end)
                if p != cur or e != cur:
                    put("q", [p, e])
        elif op == "closePath":
            out.append("z"); cur = start
    return {"mark": mark.hexdigest(), "full": all(ord(c) in cm for c in FULL), "svg": [round((x1 - x0) * s), round((y1 - y0) * s), "".join(out)]}


def main():
    CACHE.mkdir(parents=True, exist_ok=True)
    fams = list(catalogue())
    with cf.ThreadPoolExecutor(24) as x:
        list(x.map(fetch, fams))
    fams = [o for o in fams if o.get("own") or o["w"]]
    with Pool() as p:
        drawn = p.map(draw, fams, 16)
    seen, keys, kept = set(), {k.lower() for k in OWN}, []
    for o, d in sorted(zip(fams, drawn), key=lambda q: not q[0].get("own")):
        if not d or d["mark"] in seen and not o.get("own"):
            continue
        seen.add(d["mark"])
        if not o.get("own"):
            o["k"] = re.sub(r"\W", "", o["n"], flags=re.A)
            if not o["k"][0].isalpha() or o["k"].lower() in keys:
                o["k"] = "F" + o["k"] if not o["k"][0].isalpha() else o["k"] + "Base"
            assert o["k"].lower() not in keys, o["k"]
            keys.add(o["k"].lower())
        kept.append({**o, **d})
    rank = {o["n"]: i for i, o in enumerate(fams)}
    kept.sort(key=lambda o: rank[o["n"]])

    for d in ("g", "noms"):
        shutil.rmtree(OUT / d, ignore_errors=True)
        (OUT / d).mkdir(parents=True)
    rows, by = [], collections.defaultdict(list)
    for o in kept:
        for w in [] if o.get("own") else o["w"]:
            shutil.copyfile(CACHE / f"{o['id']}-{w}.ttf", OUT / "g" / f"{o['k']}-{w}.ttf")
        by[o["c"]].append(o["svg"])
        rows.append("|".join([o["n"], "" if o["k"] == re.sub(r"\W", "", o["n"], flags=re.A) else o["k"], o["c"] + ("" if o["full"] else "-"), "" if o.get("own") else ",".join(o["w"])]))
    for c, l in by.items():
        for i in range(0, len(l), PER):
            (OUT / "noms" / f"{c}{i // PER}.json").write_text(json.dumps(l[i:i + PER], separators=(",", ":")))
    (ROOT / "src/front/fonts-list.js").write_text(
        "// Écrit par scripts/fonts/build.py : ne pas modifier à la main.\n"
        "// Une police par ligne, de la plus à la moins utilisée : nom | clé, si elle n'est pas le nom sans espaces | famille (s, r, d, h, m ; « - » : signes manquants pour un document) | graisses (vide : police déjà dans core.js).\n"
        f"export const PER = {PER};\nexport const LIST = `{chr(10).join(rows)}`;\n", encoding="utf-8")
    new = [o for o in kept if not o.get("own")]
    texts = {}
    for o in new:
        head, _, body = o["copy"].replace("\r", "").partition("-----------------------------------------------------------")
        if o["lic"] == "OFL-1.1" and body and o["lic"] not in texts:
            texts["OFL-1.1"] = "-----------------------------------------------------------" + body
        if o["lic"] == "Apache-2.0" and "Version 2.0, January 2004" in o["copy"]:
            texts.setdefault("Apache-2.0", o["copy"])
    lines = [f"{o['n']} ({o['lic']}) : {' '.join(copyright_of(o).split())}" for o in sorted(new, key=lambda o: o["n"].lower())]
    (OUT / "LICENCES.txt").write_text("Font files in the g/ folder: unmodified Latin files from the Google Fonts catalogue, published by Fontsource (https://fontsource.org).\nEach family stays under its own licence, named after it. The full licence texts follow the list.\n\n" + "\n".join(lines) + "".join(f"\n\n\n===== {k} =====\n\n{v.strip()}" for k, v in sorted(texts.items(), reverse=True)) + "\n", encoding="utf-8")
    print(len(kept), "polices,", len(new), "nouvelles,", sum(len(o["w"]) for o in new), "fichiers,", sum(f.stat().st_size for f in (OUT / "g").iterdir()) // 10**6, "Mo ; licences :", dict(collections.Counter(o["lic"] for o in new)), "; textes :", list(texts))
    print("sans ligne de copyright :", [o["n"] for o in new if not copyright_of(o)][:20])


def copyright_of(o):
    head = o["copy"].partition("This Font Software is licensed")[0].strip()
    if o["lic"] == "OFL-1.1" and head and len(head) < 1500:
        return head
    for n in TTFont(file_of(o))["name"].names:
        if n.nameID == 0:
            return str(n)
    return ""


if __name__ == "__main__":
    sys.exit(main())
