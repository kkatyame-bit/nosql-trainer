"""Assemble the student site from an explicit list. Never publish the checkout itself."""
import hashlib
import json
import os
from pathlib import Path
import shutil
import stat
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MODULES = ("integrations", "brokers", "design")
FILES = set("""
README.md RUN.txt index.html trainer.html START.html practice.html worksheet.html
explorer.html databases.cmd clients.cmd clients.yaml lab/inspect.js
TZ.html TZ.txt club.png opening.png architecture.html inside.html services.html engine.html
workbook.html Workbook.pdf NoSQL-90-Student.pdf speed.html scale.html start.cmd core.cmd stop.cmd
compose.yaml .dockerignore lab/.dockerignore lab/Dockerfile lab/package.json
lab/package-lock.json lab/data.js lab/desk.html lab/server.js lab/pg-demo.js
data/01-mongo.json data/02-redis.txt data/03-graph.cypher data/04-visits.cql
data/05-qdrant.http data/06-search.http data/07-clickhouse-prefix.sql data/08-postgres.sql
studio/index.html studio/.dockerignore studio/package.json studio/package-lock.json
studio/Dockerfile studio/lab.js studio/compose.yaml studio/start.cmd studio/full.cmd
studio/stop.cmd studio/README.md
""".split())
FILES.update(f"{m}/{f}" for m in MODULES for f in ("index.html", "task.md", "workbook.pdf"))
FILES.update(("design/workshop.html", "studio/design.js"))
FILES.update(("studio/tickets.js", "studio/ticket-contract.js", "brokers/producer.html", "brokers/kafka.postman_collection.json"))
FILES.update(("studio/meeting.js", "integrations/meeting.html", "integrations/2gis.html", "integrations/2gis.postman_collection.json"))
FILES.update(["clients.html","panels.cmd","panels-stop.cmd","panels.yaml","elk/compose.yaml","elk/club.conf","elk/events.ndjson","elk/view.json","elk/default.json","elk/start.cmd","elk/stop.cmd"])


def require(condition, error):
    if not condition:
        raise ValueError(error)


def check():
    for name in sorted(FILES | {"Student.zip", ".nojekyll"}):
        p = ROOT / name
        require(p.is_file() and not p.is_symlink() and p.resolve() == p, f"Missing or unsafe file: {name}")
        require(name == ".nojekyll" or p.stat().st_size, f"Empty file: {name}")
        if p.suffix == ".pdf":
            require(p.read_bytes().startswith(b"%PDF-"), f"Invalid PDF: {name}")
        if p.suffix == ".json":
            json.loads(p.read_text(encoding="utf-8-sig"))
        if p.suffix == ".js":
            subprocess.run(["node", "--check", str(p)], check=True)
        if p.suffix in {".js", ".html", ".md", ".txt"}:
            body = p.read_text(encoding="utf-8-sig")
            for marker in ("Teacher/", "KEYS.md", "START-HERE", "Festival.html", "teacher-keys",
                           "Ответы преподавателя", "BEGIN PRIVATE KEY", "github_pat_"):
                require(marker not in body, f"Publication check failed: {name}")
        if p.suffix == ".html":
            require("<html" in body.lower() and "</html>" in body.lower(), f"Incomplete HTML: {name}")
            subprocess.run(["node", "-e", JS_CHECK, str(p)], check=True)
    with zipfile.ZipFile(ROOT / "Student.zip") as archive:
        expected = {"Student/" + name for name in FILES}
        require(len(archive.infolist()) == len(expected) and set(archive.namelist()) == expected,
                "Unexpected, missing or duplicate files in Student.zip")
        for info in archive.infolist():
            name = info.filename.removeprefix("Student/")
            p = ROOT / name
            require(not stat.S_ISLNK(info.external_attr >> 16) and p.stat().st_size == info.file_size
                    and p.read_bytes() == archive.read(info), f"Archive mismatch: {name}")
    print(f"Verified {len(FILES)} files including {sum(f.endswith('.html') for f in FILES)} HTML pages.")


JS_CHECK = r"""
const fs = require('node:fs'), vm = require('node:vm');
const filename = process.argv[1];
const html = fs.readFileSync(filename, 'utf8');
for (const [, script] of html.matchAll(/<script\s*>([\s\S]*?)<\/script\s*>/gi)) {
  new vm.Script(script, { filename });
}
"""


def assemble(folder):
    folder.mkdir()
    for name in sorted(FILES | {"Student.zip", ".nojekyll"}):
        target = folder / name
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / name, target)
    revision = os.environ.get("GITHUB_SHA") or subprocess.check_output(
        ["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    (folder / "revision.txt").write_text(revision + "\n", encoding="ascii")
    digest = hashlib.sha256((folder / "Student.zip").read_bytes()).hexdigest()
    print(f"Student.zip SHA-256: {digest}")
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8") as summary:
            print("### Ученический сайт собран", file=summary)
            print(f"Проверено файлов в Student.zip — {len(FILES)}. Коммит \x60{revision}\x60.", file=summary)
            print(f"\nSHA-256 архива \x60{digest}\x60", file=summary)


if __name__ == "__main__":
    check()
    if len(sys.argv) > 1:
        assemble(Path(sys.argv[1]))
