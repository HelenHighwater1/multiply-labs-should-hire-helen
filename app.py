import json
from dataclasses import dataclass

from flask import Flask, jsonify, request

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


def parse_plan(body) -> list[Step]:
    if not isinstance(body, dict) or not isinstance(body.get("steps"), list):
        raise ValueError('Expected JSON like {"steps": [...]}.')

    plan = []
    for raw in body["steps"]:
        try:
            step = Step(**raw)
        except TypeError:
            raise ValueError(f"Bad step: {json.dumps(raw)}")
        if not isinstance(step.name, str) or not isinstance(step.resource, str):
            raise ValueError(f"Bad step: {json.dumps(raw)}")
        if not all(isinstance(t, int) for t in (step.start, step.end, step.max_gap or 0)):
            raise ValueError(f"{step.name}: times must be whole minutes.")
        if not 0 <= step.start < step.end:
            raise ValueError(f"{step.name}: start must be at least 0 and before end.")
        plan.append(step)

    names = [s.name for s in plan]
    if len(names) != len(set(names)):
        raise ValueError("Step names must be unique.")
    for s in plan:
        if s.after and s.after not in names:
            raise ValueError(f"{s.name} runs after unknown step {s.after}.")

    return plan


app = Flask(__name__, static_folder="public", static_url_path="")


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.post("/api/validate")
def validate_plan():
    try:
        plan = parse_plan(request.get_json(force=True, silent=True))
    except ValueError as e:
        return jsonify(error=str(e)), 400
    return jsonify(errors=validate(plan))


if __name__ == "__main__":
    app.run(debug=True, port=5050)