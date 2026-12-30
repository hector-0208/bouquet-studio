"""Build Atelier Flora WebP layers from curated scans. Requires Pillow, NumPy and SciPy.

From the repository root, run:
    py -m pip install Pillow numpy scipy
    py scripts/build_plates.py
    py scripts/build_plates.py --foliage-only

Flower profiles use quarter-size scan coordinates and Commons page IDs.
The two hand-staged foliage profiles use full-size scan coordinates.
"""
import argparse
import hashlib
import json
import os
import re
import tempfile
from pathlib import Path
from urllib.parse import unquote

import numpy as np
from PIL import Image, ImageDraw, features
from scipy import ndimage as ndi
from scipy.interpolate import CubicSpline

ASSETS = Path(__file__).resolve().parents[1] / "assets"
INPUT = ASSETS / "plates-candidates"
OUTPUT = ASSETS / "plates"
MAX_EDGE = 1440
SCALE = 4

# Anchor and flower center in pixels on the registered, cropped WebPs.
# Record dates for modern reproductions are explicitly distinguished.
REDOUTE = "Pierre-Joseph Redouté"
REGISTRATION = {
    14953049: ((665, 1286), (589, 297), "Rosa alba Regalis", REDOUTE, "Rosa alba Regalis", "2010 photograph by Georges Jansoone"),
    150889968: ((598, 1320), (574, 382), "Rosa alba foliacea", REDOUTE, "Les Roses III", "1824"),
    76155808: ((583, 1286), (597, 361), "Rosa damascena subalba", "Henry Joseph Redouté", "Les Roses", "1817"),
    8670071: ((434, 1320), (522, 378), "Rosa gallica aurelianensis", REDOUTE + ", Eustache-Hyacinthe Langlois", "Les Roses", "1824"),
    8672049: ((597, 1286), (547, 360), "Rosa gallica pontiana", REDOUTE, "Les Roses", "1824"),
    8676079: ((519, 1286), (451, 374), "Rosa gallica regalis", REDOUTE, "Les Roses", "1824"),
    21346661: ((324, 1286), (376, 381), "Tulipa agenensis", REDOUTE, "Les Liliacées", "1802–1816"),
    21346664: ((285, 1286), (406, 178), "Tulipa sylvestris", REDOUTE, "Les Liliacées", "1802–1816"),
    21346665: ((487, 1270), (552, 193), "Tulipa suaveolens", REDOUTE, "Les Liliacées", "1802–1816"),
}
ACTIVE_VIEWS = {
    "classicRose": ["rose-classic-14953049", "rose-garden-8672049"],
    "gardenRose": ["rose-garden-8670071", "rose-garden-8676079"],
    "tulip": ["tulip-21346665", "tulip-21346664", "tulip-21346661"],
    "babysBreath": ["babys-breath-paniculata"],
    "eucalyptus": ["eucalyptus-4333"],
}

# These loose Commons downloads are absent from the automated candidate index.
# Pin the exact staged files, including the 1920 px derivative of Fitch's plate.
FOLIAGE = {
    "babysBreath": dict(
        filename="Illustration_Gypsophila_paniculata0.jpg", size=(1358, 2297),
        anchor=(233, 1320), center=(440, 284),
        sha256="3c813bc898a2c6cd98493eb9a4300f8f9883a89e7aa0b0fb01376ef1a7df36cc",
        botanical="Gypsophila paniculata", artist="Otto Wilhelm Thomé",
        work="Flora von Deutschland, Österreich und der Schweiz", year="1885",
        note="Flowering stem B isolated at both crossings. Engraved floret outlines retain the white interiors."),
    "eucalyptus": dict(
        filename="1920px-Curtis's_Botanical_Magazine,_Plate_4333_(Volume_73,_1847).jpg", size=(1920, 2267),
        anchor=(289, 1300), center=(312, 334),
        sha256="e8fca1be390f5adecb1ffb4a482e522ecee9a0bdc32faeb89a9b32c4217e5ef4",
        botanical="Eucalyptus macrocarpa", artist="Walter Hood Fitch",
        work="Curtis's Botanical Magazine, Vol. 73, Plate 4333", year="1847",
        note="Upper-left leafy shoot only. The visible stem is extended from its own engraving below the leaf crossing."),
}

# These curves follow the actual lobes of the near-paper-white flowers. Keep the
# interior opaque even where the lightest engraved detail is indistinguishable.
WHITE_ROSE = [
    (92,115),(94,109),(94,101),(99,94),(103,92),(107,83),(111,77),
    (112,70),(118,63),(128,60),(136,61),(141,63),(151,58),(163,57),
    (170,59),(177,64),(181,74),(182,83),(180,91),(191,88),(201,88),
    (210,90),(214,96),(213,104),(210,108),(214,112),(214,121),(211,132),
    (209,142),(205,155),(201,160),(198,166),(185,172),(174,172),
    (164,168),(155,166),(147,170),(137,170),(125,168),(120,165),
    (115,160),(110,158),(107,151),(110,141),(105,134),(97,130),(93,125)
]
WHITE_BUDS = [
    [(23,94),(24,84),(27,77),(30,78),(35,84),(40,97),(37,104),(32,96),
     (27,78),(28,94),(29,107),(25,102)],
    [(69,83),(69,77),(74,72),(79,72),(86,78),(88,89),(86,101),
     (83,106),(78,108),(74,101),(70,95)]
]
DAMASK = [
    (176,139),(176,130),(179,119),(186,103),(190,99),(193,105),(205,100),
    (216,96),(224,97),(231,106),(234,100),(248,94),(261,94),(267,97),
    (268,103),(273,103),(280,109),(285,118),(282,127),(278,131),
    (287,129),(297,134),(301,145),(301,158),(297,168),(289,176),
    (279,181),(275,188),(263,196),(251,200),(236,198),(221,190),
    (215,183),(206,186),(193,183),(184,175),(174,169),(173,158),(177,146),(183,139)
]
DAMASK_RIGHT = [
    (286,113),(297,99),(308,92),(323,90),(330,82),(339,77),(349,79),
    (357,83),(366,81),(378,86),(384,94),(385,103),(398,104),(411,111),
    (418,120),(420,131),(417,137),(418,148),(415,152),(416,163),(410,171),
    (402,171),(398,177),(390,181),(377,181),(367,177),(361,171),(354,178),
    (344,183),(334,183),(327,178),(331,167),(328,164),(320,167),(307,171),
    (307,157),(311,142),(304,140),(297,132),(290,122)
]
DAMASK_LOW = [
    (164,229),(166,218),(178,211),(190,208),(194,198),(201,190),
    (218,189),(245,195),(251,202),(252,209),(264,209),(273,214),
    (279,225),(281,241),(276,252),(284,262),(284,275),(277,286),
    (264,295),(251,302),(236,301),(226,292),(217,300),(205,301),
    (196,300),(190,294),(181,290),(173,281),(171,267),(176,259),
    (169,258),(162,252),(159,243),(160,234)
]
DAMASK_BUD = [
    (288,180),(296,172),(311,167),(321,164),(324,166),(331,165),
    (325,175),(319,183),(309,191),(297,196),(289,193),(293,191),
    (301,182),(313,173),(302,178),(295,178)
]

# Where a leaf and a petal meet, color alone cannot locate their shared edge.
# Follow the crossings and let foreground alpha supply the exposed outer edges.
AGENENSIS_CUP = [
    (124,164),(147,183),(154,188),(160,195),(163,201),(165,205),
    (164,198),(163,188),(164,175),(168,145),(223,144),(234,170),
    (235,199),(243,192),(274,175),(275,212),(240,245),(230,253),
    (236,253),(267,259),(280,288),(282,307),(285,315),(290,322),
    (285,318),(279,316),(268,315),(239,310),(231,292),(224,280),
    (219,270),(209,262),(204,265),(198,269),(193,266),(182,263),
    (173,259),(165,254),(159,249),(156,244),(142,230)
]

# (left, top, right, bottom) excludes the caption, margins and any bulb.
# Rectangles below the flower restrict the crop to the cut end of the stem.
PLATES = {
    14953049: dict(
        bounds=(12, 29, 394, 441), paper=(189,177,163), threshold=32,
        note="Muted blush under uneven warm paper. The left guard petals have a traced edge.",
        curves=[[(108,115),(112,104),(119,101),(121,93),(130,83),(134,84),
                 (136,89),(141,88),(152,73),(164,71),(178,74),(188,71),(202,78),
                 (220,76),(233,82),(239,87),(246,90),(250,99),(249,110),(259,111),
                 (260,124),(259,138),(252,149),(249,154),(247,163),(240,169),
                 (236,169),(236,173),(221,176),(207,174),(201,174),(195,169),
                 (187,170),(175,167),(163,172),(154,169),(141,165),(131,155),
                 (122,149),(113,139),(110,135)]],
        buds=[(55,91,109,135),(198,47,224,72),(259,95,291,131)]),
    150889968: dict(
        bounds=(0, 5, 294, 388), paper=(242,231,232), threshold=28,
        note="Very low contrast at the upper and left petal rims. Fine sepals and the left leaf reach the scan edge.",
        curves=[WHITE_ROSE, *WHITE_BUDS], centers=[(153,109,19,19)], buds=[(187,45,199,66)]),
    76155808: dict(
        bounds=(26, 24, 447, 567), paper=(228,224,215), threshold=22,
        note="Three pale overlapping blooms share the paper tone, especially at upper right. Tint as a single cluster.",
        curves=[DAMASK,DAMASK_RIGHT,DAMASK_LOW,DAMASK_BUD], centers=[(242,143,23,21),(359,124,23,20),(225,244,24,21)],
        buds=[(287,40,306,74)], tail=(460,195,280)),
    8670071: dict(
        bounds=(24, 23, 314, 458), paper=(253,249,218), threshold=37,
        note="Clear pink edges. Side buds touch the main flower and the two stems cross below.",
        flower=(62,29,304,214), centers=[(199,128,22,16)], tail=(433,148,173),
        exclude=[[(143,198),(148,200),(155,217),(145,218)],
                 [(163,204),(168,202),(171,207),(179,211),(169,220),(160,218)],
                 [(196,209),(199,208),(211,210),(212,206),(222,210),(235,210),
                  (237,216),(189,217)]]),
    8672049: dict(
        bounds=(14, 25, 344, 469), paper=(250,252,230), threshold=18,
        note="Strong petal contrast. Overlapping lower leaf fans form a dense, wide silhouette.",
        flower=(96,36,266,202), tail=(451,176,206)),
    8676079: dict(
        bounds=(25, 18, 352, 481), paper=(255,255,255), threshold=20,
        note="Dense overlapping foliage. A foreground bud and diagonal stem cross the lower-left petals.",
        flower=(29,38,269,226), tail=(465,174,207),
        exclude=[[(151,191),(160,199),(170,208),(180,217),(194,228),(201,228),
                  (182,214),(171,205),(162,196),(157,189)],
                 [(143,214),(155,219),(163,222),(177,225),(187,226),(183,222),
                  (165,221),(155,217),(150,214)]]),
    21346661: dict(
        bounds=(64, 76, 390, 610), paper=(239,228,182), threshold=32,
        note="Two leaves pass behind the open flower. The reflexed petal meets the right blade.",
        cup=AGENENSIS_CUP, yellow=True),
    21346664: dict(
        bounds=(90, 8, 385, 465), paper=(236,222,174), threshold=32,
        note="The yellow tips have little luminance contrast against the paper. Blue-channel separation protects them.",
        flower=(160,15,292,127), yellow=True, tail=(384,165,253)),
    21346665: dict(
        bounds=(100, 30, 340, 397), paper=(236,223,179), threshold=32,
        note="Isolated cup with good contrast. The lower leaves cross behind the stem.",
        flower=(213,36,292,136), tail=(344,205,275)),
}


def rectangle(shape, bounds):
    mask = np.zeros(shape, dtype=bool)
    x, y, right, bottom = (v * SCALE for v in bounds)
    mask[y:bottom, x:right] = True
    return mask


def curve_mask(shape, curves):
    mask = Image.new("1", shape[::-1])
    draw = ImageDraw.Draw(mask)
    for curve in curves:
        points = np.array([*curve, curve[0]]) * SCALE
        knots = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]
        spline = CubicSpline(knots, points, bc_type="periodic")
        draw.polygon([tuple(p) for p in spline(np.arange(0, knots[-1], 1))], fill=1)
    return np.array(mask)


def polygon_mask(shape, vertices):
    mask = Image.new("1", shape[::-1])
    ImageDraw.Draw(mask).polygon([(x * SCALE, y * SCALE) for x, y in vertices], fill=1)
    return np.array(mask)


def keep_components(mask, minimum):
    labels, _ = ndi.label(mask, structure=np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    sizes[0] = 0
    return sizes[labels] >= minimum


def segment(rgb, profile, plate_id):
    red, green, blue = rgb.astype(np.int16).transpose(2, 0, 1)
    shape = red.shape
    region = rectangle(shape, profile["bounds"])
    if "tail" in profile:
        y, left, right = profile["tail"]
        region[y*SCALE:, :left*SCALE] = False
        region[y*SCALE:, right*SCALE:] = False

    pr, pg, pb = profile["paper"]
    pigment = np.maximum(pr - red, pg - green)
    if profile.get("yellow"):
        pigment = np.maximum(pigment, pb - blue)
    foreground = region & (pigment > profile["threshold"])
    if plate_id == 150889968:
        # The left bud's fine outer sepal fades to paper at its attachment.
        foreground |= rectangle(shape, (21, 75, 27, 92)) & (pigment > 12)
    petals = curve_mask(shape, profile.get("curves", []))
    foreground |= petals
    foreground = keep_components(foreground, 420)
    # Remove scan grit and seal tiny pinholes without filling spaces between leaves.
    foreground = ~keep_components(~foreground, 90)
    if "cup" in profile:
        petals = foreground & polygon_mask(shape, profile["cup"])
        petals |= foreground & rectangle(shape, (125,145,290,322)) & (red - green > 47)
    elif "flower" in profile:
        head = rectangle(shape, profile["flower"])
        if plate_id in (21346664, 21346665):
            petals = head & foreground
        else:
            petals = head & foreground & (red > green + 5)
    for bounds in profile.get("buds", []):
        petals |= rectangle(shape, bounds) & foreground & (red > green + 14)
    for vertices in profile.get("exclude", []):
        petals &= ~polygon_mask(shape, vertices)
    for x, y, rx, ry in profile.get("centers", []):
        box = rectangle(shape, (x-rx,y-ry,x+rx,y+ry))
        petals[box & (green > blue + 22)] = False
    petals = keep_components(petals, 45)
    return foreground, petals & foreground



def layers(image, profile, plate_id):
    rgb = np.asarray(image.convert("RGB"))
    foreground, petals = segment(rgb, profile, plate_id)
    if not petals.any() or not (foreground & ~petals).any():
        raise ValueError(f"Empty layer for {plate_id}")
    x, y, right, bottom = Image.fromarray(foreground).getbbox()
    crop = (max(0, x-4), max(0, y-4), min(image.width, right+4), min(image.height, bottom+4))
    area = np.s_[crop[1]:crop[3], crop[0]:crop[2]]
    rgb, foreground, petals = rgb[area], foreground[area], petals[area]

    # Map the engraving's value range onto a neutral ramp, preserving dark folds.
    luminance = np.asarray(Image.fromarray(rgb).convert("L"), dtype=np.float32)
    low, high = np.percentile(luminance[petals], [1, 99])
    gray = np.clip(40 + (luminance - low) * 207 / max(high - low, 42), 18, 255).astype("uint8")
    size = tuple(round(n * min(1, MAX_EDGE / max(foreground.shape))) for n in foreground.shape[::-1])
    # Resample in premultiplied alpha. A thin overlap under the petal edge
    # prevents a transparent seam when the mask is painted over the base.
    foliage = ndi.binary_dilation(foreground & ~petals) & foreground
    base = Image.fromarray(rgb)
    base.putalpha(Image.fromarray(foliage.astype("uint8") * 255))
    mask = Image.fromarray(gray).convert("RGB")
    mask.putalpha(Image.fromarray(petals.astype("uint8") * 255))
    return [layer.resize(size, Image.Resampling.LANCZOS) for layer in (base, mask)], crop


def gypsophila(scan):
    # Follow stem B around the detached studies and along the two blades
    # crossing stem A. The left margin is much darker than the right.
    region = Image.new("1", scan.size)
    ImageDraw.Draw(region).polygon([
        (120,200),(600,138),(1020,110),(1116,178),(1120,438),(1130,531),(1200,575),
        (1180,810),(1000,810),(1000,1000),(753,1100),(740,1245),
        (784,1260),(849,1234),(849,1243),(803,1269),(760,1295),
        (650,1420),(572,1520),(680,1460),(680,1500),(524,1633),
        (487,1680),(402,1850),(370,1842),(432,1720),(470,1665),
        (477,1613),(484,1574),(471,1380),(547,1430),(488,1110),
        (411,1020),(120,985)
    ], fill=1)
    rgb = np.asarray(scan)
    red = rgb[:, :, 0].astype(np.float32)
    paper = ndi.maximum_filter(ndi.gaussian_filter(red, 4), size=65)
    ink = paper - red
    # Restrict hole filling to measured flower tips. Otherwise the gaps
    # between forked stems also trap triangles of yellow paper.
    tips = Image.new("1", scan.size)
    draw = ImageDraw.Draw(tips)
    for x,y in [
        (720,165),(766,160),(802,165),(852,150),(882,155),(918,137),
        (954,155),(990,157),(1004,193),(1013,238),(1055,243),(1091,298),
        (1095,346),(951,229),(836,193),(825,221),(692,195),(665,231),
        (661,267),(665,294),(717,287),(742,294),(735,330),(583,305),
        (567,338),(655,346),(632,377),(576,413),(537,395),(497,382),
        (505,408),(495,450),(458,347),(415,354),(390,402),(408,433),
        (359,386),(328,397),(319,426),(300,437),(292,467),(338,475),
        (439,482),(383,544),(440,534),(377,576),(265,528),(242,542),
        (244,586),(220,603),(227,651),(255,672),(300,662),(324,642),
        (245,693),(209,740),(230,759),(190,799),(214,856),(293,833),
        (267,880),(284,945),(405,681),(380,697),(441,675),(568,741),
        (524,583),(562,564),(606,545),(634,541),(672,563),(698,591),
        (704,626),(724,644),(720,673),(720,454),(700,503),(791,430),
        (837,455),(854,536),(983,467),(1031,470),(1080,520),(923,580),
        (1030,610),(1112,573),(1171,585),(1083,652),(1109,656),(1132,668),
        (1137,712),(1114,773),(1040,651)
    ]:
        draw.ellipse((x-18,y-18,x+18,y+18), fill=1)
    tips = np.asarray(tips)
    strokes = keep_components(np.asarray(region) & (ink > np.where(tips, 24, 38)), 40)
    closed = ndi.binary_closing(strokes, iterations=1)
    enclosed = ~keep_components(~closed, 150) & ~closed
    white = tips & (ndi.binary_dilation(enclosed) | (closed & ~strokes)) & ~strokes
    alpha = np.where(strokes, np.clip((ink-24)/88, 0, 1), 0)
    # Remove the paper contribution from partially covered edge pixels.
    color = rgb.astype(np.float32)
    edge = strokes & (alpha < 1)
    matte = paper[edge, None] - [0, 17, 64]
    color[edge] = matte + (color[edge] - matte) / np.maximum(alpha[edge, None], .15)
    # Neutralize the aged paper inside the engraved white petals only.
    color[white] += [0, 13, 53]
    alpha[white] = 1
    layer = Image.fromarray(color.clip(0, 255).astype("uint8"))
    layer.putalpha(Image.fromarray((alpha*255).astype("uint8")))
    crop = layer.getbbox()
    return layer.crop(crop), crop


def eucalyptus(scan):
    # The highlights on the leaves are the same color as the paper. Trace
    # the contour and negative spaces, including where lower leaves overlap.
    crop = (50, 10, 900, 960)
    layer = scan.crop(crop)
    mask = Image.new("L", (layer.width*2, layer.height*2))
    draw = ImageDraw.Draw(mask)

    def trace(points, fill=255):
        draw.polygon([((x-crop[0])*2, (y-crop[1])*2) for x,y in points], fill)

    trace([
        (287,71),(292,79),(304,73),(352,61),(375,60),(409,63),(433,70),
        (436,52),(434,41),(423,24),(464,47),(471,37),(474,23),(481,19),
        (483,30),(494,32),(499,25),(510,21),(516,21),(517,28),(528,40),
        (517,35),(538,74),(578,62),(599,53),(618,52),(652,29),(678,19),
        (663,27),(654,42),(653,56),(657,69),(684,104),(694,125),
        (729,118),(770,116),(805,115),(811,95),(824,69),(819,93),(821,111),
        (841,100),(861,75),(842,109),(826,130),(843,165),(868,205),
        (881,239),(877,264),(864,304),(841,349),(864,373),(877,399),
        (886,431),(885,460),(879,489),(864,523),(826,586),(810,626),
        (796,675),(780,709),(762,733),(741,749),(716,758),(695,761),
        (686,784),(679,791),(737,936),(693,953),(659,865),(637,819),
        (615,785),(617,810),(613,826),(600,839),(579,842),(537,830),
        (475,820),(397,808),(356,795),(323,778),(285,751),(253,721),
        (220,681),(199,648),(183,605),(174,568),(169,542),(162,524),
        (132,488),(128,477),(130,464),(136,481),(151,501),(169,515),
        (191,526),(229,534),(170,491),(129,448),(115,426),(105,394),
        (102,370),(104,341),(102,332),(83,305),(78,289),(60,263),
        (80,278),(121,322),(148,340),(165,347),(215,357),(262,372),
        (334,398),(315,372),(295,331),(289,312),(281,253),(243,213),
        (212,183),(158,141),(125,97),(155,114),(190,123),(235,125),
        (296,140),(287,88),(250,97),(286,83)
    ])
    for gap in [
        [(294,87),(320,86),(350,92),(389,115),(377,149),(331,133),(308,118),(296,100)],
        [(682,246),(758,198),(800,158),(797,197),(783,242),(765,281),
         (754,260),(750,234),(743,270),(738,324),(725,367),(707,405),
         (676,447),(599,539),(590,522),(567,442),(593,455),(611,448),
         (617,441),(630,438),(646,423),(659,402),(671,360),(674,326),(673,277)],
        [(146,468),(187,493),(259,534),(246,534),(209,510),(182,493)]
    ]:
        trace(gap, 0)
    layer.putalpha(mask.resize(layer.size, Image.Resampling.BOX))
    # Align the exposed internode vertically. Continue its actual engraved
    # texture under the occlusion so the tie lands on a narrow bare stem.
    theta = np.arctan(.4)
    c, s = np.cos(theta), np.sin(theta)
    upright = layer.transform((1000, 1000), Image.Transform.AFFINE,
                              (c,s,680-crop[0]-500*c-940*s,
                               -s,c,880-crop[1]+500*s-940*c), Image.Resampling.BICUBIC)
    result = Image.new("RGBA", (1000, 1860))
    result.paste(upright.crop((0,0,1000,950)))
    strip = upright.crop((483,900,532,950)).resize((49,130), Image.Resampling.BICUBIC)
    for y in range(950, result.height, strip.height):
        strip = strip.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
        result.paste(strip, (483,y))
    return result.crop(result.getbbox()), crop


def export_plate(path, source, destination):
    plate_id = source["page_id"]
    profile = PLATES[plate_id]
    if not re.fullmatch(r"Public domain|CC0(?: 1.0)?|PD-old[-a-z0-9]*", source["license"], re.I):
        raise ValueError(f"Review rights for {path.name}")
    if hashlib.sha256(path.read_bytes()).hexdigest() != source["sha256"]:
        raise ValueError(f"Scan changed. Check provenance and tracing for {path.name}")
    with Image.open(path) as scan:
        if scan.size != (source["width"], source["height"]):
            raise ValueError(f"Dimension mismatch for {path.name}")
        (base, mask), crop = layers(scan, profile, plate_id)
    files = {}
    for name, image in (("base", base), ("petals", mask)):
        filename = f"{path.stem}-{name}.webp"
        image.save(destination / filename, "WEBP", quality=90, method=4, alpha_quality=100)
        with Image.open(destination / filename) as check:
            check.load()
            if check.mode != "RGBA" or check.size != base.size or check.getextrema()[3] != (0, 255):
                raise ValueError(f"Invalid exported layer {filename}")
            if name == "petals":
                # Measure the encoded mask, ignoring the transparent matte and fringe.
                pixels = np.asarray(check)
                values = pixels[:, :, 0][pixels[:, :, 3] > 240]
                tones = np.percentile(values, [1, 5, 15, 30, 50, 70, 85, 95, 99]).tolist()
                if any(a >= b for a, b in zip(tones, tones[1:])):
                    raise ValueError(f"Insufficient petal contrast for {filename}")
        files[name] = filename
    anchor, flower, botanical, artist, work, year = REGISTRATION[plate_id]
    if base.getpixel(anchor)[3] < 200:
        raise ValueError(f"Binding point outside stem for {path.name}")
    return dict(id=path.stem, species=source["species"], width=base.width, height=base.height,
                anchor=dict(x=anchor[0], y=anchor[1]), bloom=dict(x=flower[0], y=flower[1]),
                botanical=botanical, artist=artist, work=work, year=year, luminance=tones,
                **files, sourceFile=path.name, sourceWidth=source["width"], sourceHeight=source["height"],
                sourceCrop=crop, sourceSha256=source["sha256"], page=source["page"],
                license=source["license"], review=profile["note"])


def export_foliage(role, profile, destination):
    path = INPUT / profile["filename"]
    if hashlib.sha256(path.read_bytes()).hexdigest() != profile["sha256"]:
        raise ValueError(f"Scan changed. Check provenance and tracing for {path.name}")
    with Image.open(path) as scan:
        if scan.size != profile["size"]:
            raise ValueError(f"Dimension mismatch for {path.name}")
        extract = {"babysBreath": gypsophila, "eucalyptus": eucalyptus}[role]
        layer, crop = extract(scan)
    size = (round(layer.width * MAX_EDGE / layer.height), MAX_EDGE)
    layer = layer.resize(size, Image.Resampling.LANCZOS)
    plate_id, = ACTIVE_VIEWS[role]
    filename = f"{plate_id}-base.webp"
    layer.save(destination / filename, "WEBP", quality=94, method=5, alpha_quality=100)
    anchor = profile["anchor"]
    with Image.open(destination / filename) as check:
        if (check.mode != "RGBA" or check.size != size or check.getextrema()[3] != (0, 255)
                or check.getpixel(anchor)[3] < 240):
            raise ValueError(f"Invalid foliage layer or stem anchor for {filename}")
    title = re.sub(r"^\d+px-", "", path.name)
    return dict(id=plate_id, species=role, tintable=False, width=size[0], height=size[1],
                anchor=dict(zip("xy", anchor)), bloom=dict(zip("xy", profile["center"])),
                botanical=profile["botanical"], artist=profile["artist"], work=profile["work"],
                year=profile["year"], base=filename, sourceFile=path.name,
                sourceWidth=scan.width, sourceHeight=scan.height, sourceCrop=crop,
                sourceSha256=profile["sha256"], page="https://commons.wikimedia.org/wiki/File:" + title,
                license="Public domain", review=profile["note"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--foliage-only", action="store_true", help="Reuse the existing rose and tulip records and WebPs")
    args = parser.parse_args()
    if not features.check("webp"):
        raise RuntimeError("Install Pillow with WebP support")
    records = json.loads((INPUT / "candidates.json").read_text(encoding="utf-8"))
    by_name = {record["filename"]: record for record in records}
    # The handwritten list can include wish-list entries without a local file.
    # Match by Commons page, never by order or a similar botanical name.
    source_list = INPUT / "sources.txt"
    listed = set()
    if source_list.exists():
        for line in source_list.read_text(encoding="utf-8-sig").splitlines():
            if line.strip():
                listed.add(unquote(line.split("|")[-1].strip()).replace(" ", "_"))
    plates = []
    scans = []
    if args.foliage_only:
        existing = json.loads((OUTPUT / "manifest.json").read_text(encoding="utf-8"))
        plates = [p for p in existing["plates"] if p["species"] not in FOLIAGE]
    else:
        scans = sorted(p for p in INPUT.glob("*/*") if p.suffix.lower() in {".jpg", ".jpeg", ".png", ".tif", ".tiff", ".webp"})
    credits = [
        "# Atelier Flora botanical plates", "",
        "Source hashes match the Commons records in candidates.json or the hand-staged foliage profiles. "
        "Record dates can refer to photography or digitization.",
        "",
        "Each rose and tulip was cropped, separated from its paper and split into a color base and "
        "a grayscale petal layer. The layers share the same canvas. Tint the petal values "
        "from dark to light, preserve their alpha and composite over the base. "
        "Baby’s breath and eucalyptus each use a single untinted transparent layer.", ""
    ]
    with tempfile.TemporaryDirectory(dir=ASSETS) as staging:
        destination = Path(staging)
        for path in scans:
            source = by_name.get(path.name)
            if not source or source["species"] != path.parent.name or source["page_id"] not in PLATES:
                raise ValueError(f"Missing provenance or tracing profile for {path}")
            plates.append(export_plate(path, source, destination))
        for role, profile in FOLIAGE.items():
            plates.append(export_foliage(role, profile, destination))
        for plate in plates:
            page = unquote(plate["page"]).replace(" ", "_")
            plate["listedInSources"] = page in listed
            listed.discard(page)
            source = plate if plate.get("tintable") is False else by_name[plate["sourceFile"]]
            title = source.get("title", plate["botanical"])
            credit = source.get("credit") or f"{plate['work']}. {plate['review']}"
            credits.extend([
                f"## {plate['id']}", "",
                f"[{title}](<{plate['page']}>)", "",
                *(["Also listed in `sources.txt`.", ""] if plate["listedInSources"] else []),
                f"{source['artist']} · {source['year']} · {source['license']}", "",
                credit, ""
            ])
            if not args.foliage_only or plate.get("tintable") is False:
                print(f"{plate['sourceFile']} -> {plate['width']} x {plate['height']}", flush=True)
        print(f"{sum(p['listedInSources'] for p in plates)} of {len(plates)} scans match sources.txt")
        staged = {re.sub(r"^\d+px-", "", p.name) for p in INPUT.iterdir() if p.is_file()}
        for page in sorted(listed):
            status = "Staged without a tracing profile" if page.split("File:")[-1] in staged else "No corresponding scan"
            print(f"{status}: {page}")
        missing = {view for views in ACTIVE_VIEWS.values() for view in views} - {p["id"] for p in plates}
        if missing:
            raise ValueError(f"Missing active views: {sorted(missing)}")
        manifest = dict(version=2, activeViews=ACTIVE_VIEWS,
                        compositing="Draw base alone if tintable is false. Otherwise tint grayscale petals, retain alpha and draw over base at (0,0).",
                        plates=plates)
        (destination / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
        (destination / "CREDITS.md").write_text("\n".join(credits), encoding="utf-8")
        OUTPUT.mkdir(exist_ok=True)
        for asset in sorted(destination.iterdir()):
            os.replace(asset, OUTPUT / asset.name)


if __name__ == "__main__":
    main()
