"""Écrit docs/news.json depuis les flux publics Google Actualités (stdlib seule).
Lancé par une tâche planifiée chez l'hébergeur (voir .github/workflows/news.yml) ou à la main. Aucune donnée personnelle."""
import json, sys, time, urllib.request, xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path
B = "https://news.google.com/rss"; L = "hl=fr&gl=FR&ceid=FR:fr"
FLUX = {"une": f"{B}?{L}", "monde": f"{B}/headlines/section/topic/WORLD?{L}", "france": f"{B}/headlines/section/topic/NATION?{L}",
        "economie": f"{B}/headlines/section/topic/BUSINESS?{L}", "tech": f"{B}/headlines/section/topic/TECHNOLOGY?{L}",
        "sciences": f"{B}/headlines/section/topic/SCIENCE?{L}", "sante": f"{B}/headlines/section/topic/HEALTH?{L}",
        "sport": f"{B}/headlines/section/topic/SPORTS?{L}", "culture": f"{B}/headlines/section/topic/ENTERTAINMENT?{L}"}
out = {"maj": datetime.now(timezone.utc).isoformat(timespec="seconds"), "sujets": {}}
for k, u in FLUX.items():
    time.sleep(1.5)  # évite les 429
    try:
        x = ET.fromstring(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"}), timeout=20).read())
        out["sujets"][k] = [{"t": i.findtext("title", "").rsplit(" - ", 1)[0], "s": i.findtext("source", ""), "u": i.findtext("link", "")} for i in x.iter("item")][:10]
    except Exception as e:
        print("échec", k, e, file=sys.stderr)
if not any(out["sujets"].values()): sys.exit("aucun flux lu : news.json inchangé")
(Path(__file__).resolve().parent.parent / "docs" / "news.json").write_text(json.dumps(out, ensure_ascii=False))
print({k: len(v) for k, v in out["sujets"].items()})
