"""Bundle the single optional conversation and shared Wifaq components."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"


def build():
    def screen(file, start, end=None):
        source = (WEB / file).read_text(encoding="utf8")
        first = source.index(start)
        last = source.index(end, first) if end else len(source)
        return source[first:last].replace("export function ", "function ")

    reports = screen("reports.js", "const titles=", "export function reportForStaff")
    reports += screen("reports.js", "export function exportReport")
    journey = screen("journey.js", "export function elapsed", "function duration")
    journey += screen("journey.js", "export function courseRows", "function nextSession")
    scenario = (HERE.parent / "showcase/scenario.js").read_text(encoding="utf8")
    slots = scenario[scenario.index("function days()"):scenario.index("const privateTimes=")]
    adapter = (HERE / "after.js").read_text(encoding="utf8")
    return "\n".join([";(() => {", reports, journey, slots, adapter, "})();"])
