"""Install Operia's project-local design skills through Codex's skill installer."""

from pathlib import Path
import os
import subprocess
import sys

root = Path(__file__).resolve().parent.parent
destination = root / ".agents" / "skills"
codex_home = Path(os.environ.get("CODEX_HOME", Path.home() / ".codex"))
installer = codex_home / "skills/.system/skill-installer/scripts/install-skill-from-github.py"
sources = {
    "dammyjay93/interface-design": ".claude/skills/interface-design",
    "shadcn-ui/ui": "skills/shadcn",
    "vercel-labs/agent-skills": "skills/web-design-guidelines",
    "pbakaus/impeccable": ".agents/skills/impeccable",
    "anthropics/skills": "skills/frontend-design",
    "uizze/uizze": "skills/uizze-ui",
    "google-labs-code/stitch-skills": "plugins/stitch-utilities/skills/design-md",
    "openai/skills": "skills/.curated/figma-implement-design",
}

failed = []
for repo, path in sources.items():
    name = Path(path).name
    if (destination / name / "SKILL.md").is_file():
        print(f"{name}: instalada", flush=True)
        continue
    result = subprocess.run(
        [sys.executable, str(installer), "--repo", repo, "--path", path, "--dest", str(destination)],
        check=False,
    )
    if result.returncode:
        failed.append(name)

if failed:
    sys.exit("No se pudieron instalar: " + ", ".join(failed))
