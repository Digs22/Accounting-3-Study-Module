"""Fetch Camtasia caption tracks for the Exam 3 lecture videos into timestamped text files."""
import re, sys, urllib.request, html, pathlib
BASE = "https://streamwww.classroom.ohio-state.edu/cob/2200SP21"
UNITS = {"TimeValueMoney": 5, "PropertyPlantEquipment": 11, "DebtFinancing": 5, "EquityFinancing": 8}
out = pathlib.Path(sys.argv[1])
pat = re.compile(r'xmpDM:duration="(\d+)" xmpDM:startTime="(\d+)".*?<rdf:li xml:lang="en-US">(.*?)</rdf:li>', re.S)
for unit, n in UNITS.items():
    for m in range(1, n + 1):
        name = f"2200{unit}M{m}"
        xml = urllib.request.urlopen(f"{BASE}/{name}/{name}_config.xml").read().decode("utf-8", "replace")
        dur = int(re.search(r'xmpDM:duration xmpDM:scale="1/1000" xmpDM:value="(\d+)"', xml).group(1)) // 1000
        lines = []
        for _, start, txt in pat.findall(xml):
            t = re.sub(r"^\{\\rtf1\s*|\}$", "", txt).replace("\\par", " ")
            t = html.unescape(re.sub(r"\s+", " ", t)).strip()
            s = int(start) // 1000
            lines.append(f"[{s//60:02d}:{s%60:02d}] {t}")
        (out / f"{unit}_M{m}.txt").write_text(f"# {name}  (video length {dur//60}:{dur%60:02d})\n" + "\n".join(lines) + "\n")
        print(f"{unit} M{m}: {dur//60}:{dur%60:02d}, {len(lines)} captions")
