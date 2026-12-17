from dataclasses import dataclass

@dataclass(frozen=True)
class Step:
    name: str
    resource: str
    start: int          # minutes
    end: int            # minutes
    after: str | None = None       # step that must finish first
    max_gap: int | None = None     # max minutes allowed after that step ends

def validate(plan: list[Step]) -> list[str]:
    errors = []
    by_name = {s.name: s for s in plan}

    for s in plan:
        if s.after:
            prev = by_name[s.after]
            if s.start < prev.end:
                errors.append(f"{s.name} starts before {prev.name} ends.")
            elif s.max_gap is not None and s.start - prev.end > s.max_gap:
                errors.append(
                    f"{s.name} starts {s.start - prev.end} min after "
                    f"{prev.name} ends. Max allowed is {s.max_gap}."
                )

    for a in plan:
        for b in plan:
            if a.name < b.name and a.resource == b.resource:
                if a.start < b.end and b.start < a.end:
                    errors.append(f"{a.name} and {b.name} overlap on {a.resource}.")

    return errors
