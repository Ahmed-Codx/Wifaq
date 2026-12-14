"""Include the existing participant screens in the offline, single-journey preview."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent / "web"


def build():
    # Keep the participant branch only. The earlier questionnaire has already
    # been submitted, so the old login, answer screens and case picker stay out.
    def screen(file, start, end=None):
        source = (WEB / file).read_text(encoding="utf8")
        first = source.index(start)
        last = source.index(end, first) if end else len(source)
        return source[first:last].replace("export function ", "function ")

    reports = screen("reports.js", "const titles=", "export function reportForStaff")
    reports += screen("reports.js", "export function participantReport")
    closure = screen("closure.js", "export function withdraw", "export function exitInbox")
    closure = closure.replace("Awaiting private contact", "Simulated request · No one will contact you")
    closure = closure.replace("بانتظار التواصل الخاص", "طلب تجريبي دون تواصل فعلي")
    journey = screen("journey.js", "const followBtn=", "export function verify")
    journey += screen("journey.js", "export function bookingInfo", "export function participant(")
    journey = journey.replace("Help requested. Waiting for the facilitator.", "Help request simulated. No facilitator will join.")
    journey = journey.replace("طلبك بانتظار المستشارة الأسرية.", "طلب تجريبي. لن تنضمّ مستشارة فعلية.")
    # Put the report on its own page. The journey screen keeps its real
    # permissions, learning and booking components and has one heading.
    journey = journey.replace("${followBtn(s)}${participantReport(s)}", "${reportButton()}")
    scenario = (HERE.parent / "showcase/scenario.js").read_text(encoding="utf8")
    slots = scenario[scenario.index("function days()"):scenario.index("function open(")]
    adapter = (HERE / "after.js").read_text(encoding="utf8")
    return "\n".join([";((outerUI) => {", "const ui = Object.create(outerUI)",
                      reports, closure, journey, slots, adapter, "})(ui);"])
