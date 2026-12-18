const { useState, useEffect } = React;

const examples = [
  {
    title: "Plan for one run",
    note: "6 steps on 3 resources. Every timing window is met.",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 30 },
      { name: "activate", resource: "arm_2", start: 30, end: 90, after: "thaw", max_gap: 15 },
      { name: "transduce", resource: "arm_1", start: 90, end: 150, after: "activate", max_gap: 30 },
      { name: "expand", resource: "incubator", start: 150, end: 390, after: "transduce", max_gap: 30 },
      { name: "wash", resource: "arm_2", start: 390, end: 420, after: "expand", max_gap: 30 },
      { name: "harvest", resource: "arm_1", start: 420, end: 470, after: "wash", max_gap: 30 }
    ]
  },
  {
    title: "Bad plan, caught by the validator",
    note: "Rejected plans are never sent to the robots.",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 30 },
      { name: "activate", resource: "arm_2", start: 30, end: 90, after: "thaw", max_gap: 15 },
      { name: "transduce", resource: "arm_1", start: 90, end: 150, after: "activate", max_gap: 30 },
      { name: "expand", resource: "incubator", start: 210, end: 450, after: "transduce", max_gap: 30 },
      { name: "wash", resource: "arm_2", start: 450, end: 480, after: "expand", max_gap: 30 },
      { name: "harvest", resource: "arm_1", start: 480, end: 530, after: "wash", max_gap: 30 }
    ]
  },
  {
    title: "Arm fault, then replan",
    note: "arm_2 goes down from 5h 30m to 6h 40m. Wash and harvest move later, finishing 10 min after plan 1.",
    fault: "arm down",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 30 },
      { name: "activate", resource: "arm_2", start: 30, end: 90, after: "thaw", max_gap: 15 },
      { name: "transduce", resource: "arm_1", start: 90, end: 150, after: "activate", max_gap: 30 },
      { name: "expand", resource: "incubator", start: 150, end: 390, after: "transduce", max_gap: 30 },
      { name: "arm down", resource: "arm_2", start: 330, end: 400 },
      { name: "wash", resource: "arm_2", start: 400, end: 430, after: "expand", max_gap: 30 },
      { name: "harvest", resource: "arm_1", start: 430, end: 480, after: "wash", max_gap: 30 }
    ]
  }
];

const finish = steps => Math.max(0, ...steps.map(s => s.end));
const hm = minutes => `${Math.floor(minutes / 60)}h ${minutes % 60}m`;

async function check(body) {
  try {
    const res = await fetch("/api/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error };
    return { steps: JSON.parse(body).steps, errors: data.errors };
  } catch (e) {
    return { error: e.message };
  }
}

function Badge({ result, fault }) {
  if (result.error) return <span className="badge bad">Invalid input</span>;
  const count = result.errors.length;
  if (count) return <span className="badge bad">Rejected · {count} violation{count > 1 && "s"}</span>;
  const done = hm(finish(result.steps));
  if (fault) return <span className="badge warn">Replanned · 0 violations · done at {done}</span>;
  return <span className="badge ok">Valid · 0 violations · done at {done}</span>;
}

function Timeline({ steps, errors, fault }) {
  const hours = Math.max(9, Math.ceil(finish(steps) / 60));
  const pct = minutes => `${(minutes / (hours * 60)) * 100}%`;
  const byName = Object.fromEntries(steps.map(s => [s.name, s]));
  const resources = [...new Set(steps.map(s => s.resource))];
  const failed = name => errors.some(e => e.startsWith(`${name} `) || e.includes(` and ${name} overlap`));

  return (
    <div className="chart" style={{ "--hours": hours }}>
      <div className="axis">
        <span className="label" />
        <div className="track">
          {Array.from({ length: hours + 1 }, (_, h) => (
            <span key={h} className="tick" style={{ left: pct(h * 60) }}>{h}h</span>
          ))}
        </div>
      </div>

      {resources.map(resource => (
        <div key={resource} className="row">
          <span className="label">{resource}</span>
          <div className="track">
            {steps.filter(s => s.resource === resource).map(s => {
              const prev = byName[s.after];
              const gap = prev && s.start - prev.end;
              const color = s.name === fault ? "warn" : failed(s.name) ? "bad" : "ok";
              return (
                <React.Fragment key={s.name}>
                  {s.max_gap != null && gap > s.max_gap && (
                    <div className="bar gap" style={{ left: pct(prev.end), width: pct(gap) }}>
                      {gap} &gt; {s.max_gap}
                    </div>
                  )}
                  <div className={`bar ${color}`} style={{ left: pct(s.start), width: pct(s.end - s.start) }}>
                    {s.name}
                  </div>
                </React.Fragment>
              );
            })}
            {fault && <div className="fault" style={{ left: pct(byName[fault].start) }} />}
          </div>
        </div>
      ))}
    </div>
  );
}

function PlanCard({ title, result, fault, note, children }) {
  return (
    <section className="card">
      <header>
        <h2>{title}</h2>
        {result && <Badge result={result} fault={fault} />}
      </header>
      {children}
      {result?.error && <p className="error">{result.error}</p>}
      {result?.steps && <Timeline steps={result.steps} errors={result.errors} fault={fault} />}
      {result?.errors?.map((e, i) => <p key={i} className="error">{e}</p>)}
      {note && <p className="note">{note}</p>}
    </section>
  );
}

function ExampleCard({ number, example }) {
  const [result, setResult] = useState(null);

  useEffect(() => {
    check(JSON.stringify({ steps: example.steps })).then(setResult);
  }, [example]);

  return (
    <PlanCard
      title={`${number} · ${example.title}`}
      result={result}
      fault={example.fault}
      note={example.note}
    />
  );
}

const scenarios = [
  {
    title: "Resource collision",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 60 },
      { name: "mix", resource: "arm_1", start: 30, end: 90 }
    ]
  },
  {
    title: "Too big a gap",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 30 },
      { name: "activate", resource: "arm_2", start: 200, end: 260, after: "thaw", max_gap: 15 }
    ]
  },
  {
    title: "Starts too early",
    steps: [
      { name: "thaw", resource: "arm_1", start: 0, end: 60 },
      { name: "activate", resource: "arm_2", start: 30, end: 90, after: "thaw" }
    ]
  }
];

function TryYourOwn() {
  const [text, setText] = useState(JSON.stringify({ steps: examples[1].steps }, null, 2));
  const [result, setResult] = useState(null);

  const load = steps => {
    setText(JSON.stringify({ steps }, null, 2));
    setResult(null);
  };

  return (
    <PlanCard title="Try your own plan" result={result}>
      <p className="note">Want to watch a plan get rejected? The buttons below load the three classic failures - or write your own JSON and hit Validate. The same validator checks whatever you throw at it.</p>
      <div className="scenarios">
        {scenarios.map(s => (
          <button key={s.title} onClick={() => load(s.steps)}>{s.title}</button>
        ))}
      </div>
      <textarea value={text} onChange={e => setText(e.target.value)} spellCheck="false" />
      <button onClick={async () => setResult(await check(text))}>Validate</button>
    </PlanCard>
  );
}

function App() {
  return (
    <>
      {examples.map((example, i) => (
        <ExampleCard key={example.title} number={i + 1} example={example} />
      ))}
      <TryYourOwn />
    </>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
