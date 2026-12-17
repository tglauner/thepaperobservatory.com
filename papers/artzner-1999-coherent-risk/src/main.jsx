import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import {
  twoBondModel, capitalComparison, axiomChecks, MEASURES, COHERENCE,
} from "./lib/risk.js";
import "./styles.css";

const storageKey = "artzner-1999-coherent-risk-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const money = x => x === null || x === undefined ? "—" : `$${x.toFixed(2)}`;
const pct = (x, digits = 1) => `${(x * 100).toFixed(digits)}%`;

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}

// Combined loss distribution as bars, with VaR and ES marked on the loss axis.
function LossChart({ combined, varCombined, esCombined, alpha }) {
  const box = { l: 58, r: 690, t: 34, b: 250 };
  const maxProb = Math.max(...combined.map(a => a.prob), 0.1);
  const x = loss => box.l + (loss / 220) * (box.r - box.l);
  const y = prob => box.b - (prob / maxProb) * (box.b - box.t);
  const barW = 72;
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="loss-title loss-desc">
    <title id="loss-title">Combined loss distribution of the two bonds</title>
    <desc id="loss-desc">Bars show the probability of losing 0, 100 or 200 dollars. Vertical markers show Value at Risk and Expected Shortfall at the chosen confidence level.</desc>
    {[0, 0.25, 0.5, 0.75, 1].filter(v => v <= maxProb + 0.001).map(v => <g key={v}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={box.l - 10} y={y(v) + 4} textAnchor="end">{pct(v, 0)}</text>
    </g>)}
    {combined.map(atom => <g key={atom.loss}>
      <rect className="loss-bar" x={x(atom.loss) - barW / 2} y={y(atom.prob)} width={barW} height={Math.max(2, box.b - y(atom.prob))} />
      <text x={x(atom.loss)} y={y(atom.prob) - 8} textAnchor="middle">{pct(atom.prob, 2)}</text>
      <text x={x(atom.loss)} y="272" textAnchor="middle">${atom.loss}</text>
    </g>)}
    <line className="marker-rust" x1={x(varCombined)} x2={x(varCombined)} y1={box.t - 8} y2={box.b} />
    <text className="marker-label rust-text" x={x(varCombined)} y="16" textAnchor="middle">VaR {money(varCombined)}</text>
    <line className="marker-teal" x1={x(esCombined)} x2={x(esCombined)} y1={box.t - 8} y2={box.b} />
    <text className="marker-label teal-text" x={x(esCombined)} y="302" textAnchor="middle">ES {money(esCombined)}</text>
    <text x="374" y="318" textAnchor="middle">combined loss at the horizon</text>
  </svg><figcaption><div className="legend">
    <span><i className="rust" />VaR{Math.round(alpha * 100)} — a quantile: where the tail starts</span>
    <span><i className="teal" />ES{Math.round(alpha * 100)} — the average loss inside the tail</span>
  </div><p>VaR only asks which bar the {pct(alpha, 0)} line lands in. ES averages the losses beyond it, splitting the bar the line cuts through.</p></figcaption></figure>;
}

const AXIOM_ROWS = [
  { key: "translation", name: "Translation invariance (T)", formula: "ρ(L − c) = ρ(L) − c", plain: "Add sure cash, capital falls by exactly that cash.", numbers: c => `${money(c.before)} → ${money(c.after)} after $25 cash` },
  { key: "subadditivity", name: "Subadditivity (S)", formula: "ρ(L₁ + L₂) ≤ ρ(L₁) + ρ(L₂)", plain: "A merger does not create extra risk.", numbers: c => `combined ${money(c.combined)} vs sum ${money(c.sumSingles)}` },
  { key: "positiveHomogeneity", name: "Positive homogeneity (PH)", formula: "ρ(λL) = λρ(L), λ ≥ 0", plain: "Double the position, double the capital.", numbers: c => `${money(c.single)} → ${money(c.doubled)} when doubled` },
  { key: "monotonicity", name: "Monotonicity (M)", formula: "L₁ ≤ L₂ everywhere ⇒ ρ(L₁) ≤ ρ(L₂)", plain: "A position that never loses more needs no more capital.", numbers: c => `halving every loss: ${money(c.original)} → ${money(c.improved)}` },
];

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [pPct, setPPct] = useState(4);
  const [corrPct, setCorrPct] = useState(0);
  const [alphaPct, setAlphaPct] = useState(95);
  const [measure, setMeasure] = useState("var");
  const [answer, setAnswer] = useState(null);

  const alpha = alphaPct / 100;
  const model = useMemo(() => twoBondModel({ p: pPct / 100, corr: corrPct / 100 }), [pPct, corrPct]);
  const capital = capitalComparison(model, alpha);
  const checks = axiomChecks(measure, model, alpha);
  const varFails = !capital.var.subadditiveHere;
  const clamped = Math.abs(model.effectiveCorr - corrPct / 100) > 1e-9;

  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };

  return <>
    <a className="skip-link" href="#counterexample">Skip to the experiments</a>
    <ObservatoryNav slug="artzner-1999-coherent-risk" />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE COHERENCE OBSERVATORY · 1999</p>
        <div className="hero-top"><span>ARTZNER · DELBAEN · EBER · HEATH</span></div>
        <h1>Diversify.<br /><em>Pay more capital?</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Two bonds, each so safe that Value at Risk demands no capital at all. Hold both — and VaR suddenly demands $100. Artzner, Delbaen, Eber &amp; Heath turned that absurdity into four axioms every risk measure should obey.</p>
            <p className="source-line">Philippe Artzner, Freddy Delbaen, Jean-Marc Eber &amp; David Heath, “Coherent Measures of Risk”, <em>Mathematical Finance</em> 9(3), 1999, pp. 203–228.<br />
            <a href="https://doi.org/10.1111/1467-9965.00068">Original source (DOI) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>AXIOMS</span><b>T·S</b><span>PH · M = COHERENT</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#counterexample">01 · The counterexample</a>
            <a href="#shortfall">02 · ES vs VaR</a>
            <a href="#axioms">03 · Axioms checklist</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Toy bonds, exact arithmetic.</b><span>Two identical bonds each lose $100 if they default (probability p) and nothing otherwise. Risk measures below are capital numbers for the loss distribution. Educational reconstruction in the spirit of the paper's digital-option and credit examples — not the paper's own numbers.</span></div>
      </header>

      <section id="counterexample" className="lab">
        <Heading number="01" title="VaR punishes the merger.">At 95% confidence with 4% default risk, each bond's VaR is $0 — default is beyond the quantile. Merge the two books and the chance of at least one default crosses 5%, so combined VaR jumps to $100. Move the sliders and find where the violation lives.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">TWO BONDS</p>
            <Slider id="p" label="Default probability (each)" value={pPct} min={0.5} max={10} step={0.5} display={v => `${v.toFixed(1)}%`} onChange={setPPct} />
            <Slider id="corr" label="Default correlation" value={corrPct} min={-20} max={100} step={5} display={v => `${v}%`} onChange={setCorrPct} />
            <Slider id="alpha" label="Confidence level" value={alphaPct} min={90} max={99} step={1} display={v => `${v}%`} onChange={setAlphaPct} />
            <p className="small">Each bond loses $100 on default, $0 otherwise. Joint default probability: {pct(model.p11, 2)}; neither defaults: {pct(model.p00, 2)}.{clamped && ` Correlation clamped to the feasible ${pct(model.effectiveCorr, 1)} for Bernoulli defaults.`}</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label={`VAR${alphaPct} — EACH BOND ALONE`}>{money(capital.var.single)}</Stat>
              <Stat label="SUM OF STANDALONE VAR">{money(capital.var.sumSingles)}</Stat>
              <Stat label="VAR — COMBINED BOOK">{money(capital.var.combined)}</Stat>
            </div>
            <LossChart combined={model.combined} varCombined={capital.var.combined} esCombined={capital.es.combined} alpha={alpha} />
            <p className={`interpretation${varFails ? " alert" : ""}`}>{varFails
              ? `Subadditivity fails: combined VaR ${money(capital.var.combined)} exceeds the sum of standalones ${money(capital.var.sumSingles)}. A regulator using VaR would charge more capital for the merged, diversified book — and each desk could cut its charge by splitting up. That is the paper's central complaint about quantile-based measures.`
              : `No violation at these settings: combined VaR ${money(capital.var.combined)} ≤ sum of standalones ${money(capital.var.sumSingles)} (diversification benefit ${money(capital.var.diversificationBenefit)}). Try p below ${100 - alphaPct}% with low correlation — the failure needs each default to hide beyond the quantile alone, but not together.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Why quantiles do this</h3>
          <p>A quantile records <em>where</em> the tail starts, never <em>how bad</em> it is beyond that point. Each bond's default sits in the worst {pct(pPct / 100)} of outcomes; at {alphaPct}% confidence the quantile never reaches it. Pooling two independent defaults fattens the region just beyond the quantile until the quantile itself jumps a whole $100 bar. The paper gives the same phenomenon with two digital options (each tail probability 0.8% against a 1% VaR) and with Albanese's diversified bond portfolio, where diversification <em>raises</em> 5% VaR. Jointly normal risks are the exception: there VaR is subadditive, which is why the failure hid inside normal-based systems.</p></div>}
      </section>

      <section id="shortfall" className="lab">
        <Heading number="02" title="Average the tail instead.">Expected Shortfall asks the question VaR skips: given we are in the worst {100 - alphaPct}% of outcomes, what do we lose on average? Same sliders, same bonds — but the merged book is never charged more than the sum of its parts.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">CAPITAL COMPARISON</p>
            <p className="small">Settings follow Experiment 01: p = {pPct.toFixed(1)}%, correlation {pct(model.effectiveCorr, 0)}, confidence {alphaPct}%.</p>
            <div className="button-stack">
              <button type="button" onClick={() => { setPPct(4); setCorrPct(0); setAlphaPct(95); }}>Reset to the counterexample</button>
              <button type="button" onClick={() => setCorrPct(100)}>Make defaults coincide</button>
            </div>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label={`ES${alphaPct} — EACH BOND ALONE`}>{money(capital.es.single)}</Stat>
              <Stat label="SUM OF STANDALONE ES">{money(capital.es.sumSingles)}</Stat>
              <Stat label="ES — COMBINED BOOK">{money(capital.es.combined)}</Stat>
            </div>
            <div className="ensemble"><div><p className="eyebrow">DIVERSIFICATION BENEFIT</p><h3>Sum of parts minus combined</h3>
              <p>Positive means merging saves capital. VaR's benefit can go negative — the merger penalty. ES, expected loss and worst case never do in this model; ES is the one that also prices the tail.</p></div>
              <table><thead><tr><th>Measure</th><th>Each alone</th><th>Combined</th><th>Benefit</th></tr></thead>
              <tbody>{Object.entries(MEASURES).map(([kind, { label }]) => <tr key={kind} className={kind === "es" ? "selected" : ""}>
                <th>{label}</th><td>{money(capital[kind].single)}</td><td>{money(capital[kind].combined)}</td>
                <td className={capital[kind].diversificationBenefit < -1e-9 ? "negative" : ""}>{money(capital[kind].diversificationBenefit)}</td>
              </tr>)}</tbody></table>
            </div>
            <p className="interpretation">ES charges {money(capital.es.single)} per bond even though VaR charges {money(capital.var.single)}: the tail exists whether or not the quantile reaches it. Combined ES is {money(capital.es.combined)}, a diversification benefit of {money(capital.es.diversificationBenefit)} — merging is rewarded, not fined. Raise the correlation toward 100% and the benefit shrinks to zero: perfectly correlated defaults diversify nothing.</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>TCE, WCE, and the atom problem</h3>
          <div className="equations"><p>ES<sub>α</sub>(L) = 1/(1−α) ∫<sub>α</sub><sup>1</sup> VaR<sub>u</sub>(L) du</p></div>
          <p>The paper proposes tail conditional expectation, TCE<sub>α</sub> = E[L | L ≥ VaR<sub>α</sub>], and shows it equals its worst conditional expectation (WCE) — a coherent measure — under regularity conditions. On discrete distributions with atoms, raw TCE misbehaves: here VaR<sub>95</sub> of one bond is $0, so TCE conditions on L ≥ 0 and returns the plain mean, $4. The integral form of ES above splits the atom the quantile cuts through, recovering WCE exactly; that is the version computed on this page and the one regulators later adopted (Basel's ES at 97.5%).</p></div>}
      </section>

      <section id="axioms" className="lab">
        <Heading number="03" title="Four axioms. One checklist.">A risk measure is <em>coherent</em> when it satisfies translation invariance, subadditivity, positive homogeneity and monotonicity. Pick a measure: the numbers are recomputed live on the two-bond book, the verdicts are the general theorems.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">RISK MEASURE</p>
            <div className="button-stack">
              {Object.entries(MEASURES).map(([kind, { label }]) =>
                <button key={kind} type="button" aria-pressed={measure === kind} onClick={() => setMeasure(kind)}>{label}</button>)}
            </div>
            <p className="small">Expected loss and worst-case loss are coherent too — coherence is a floor, not a guarantee of usefulness. One ignores the tail's shape, the other ignores probabilities entirely.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="MEASURE">{MEASURES[measure].label}</Stat>
              <Stat label="AXIOMS SATISFIED">{AXIOM_ROWS.filter(r => COHERENCE[measure][r.key]).length} / 4</Stat>
              <Stat label="COHERENT?">{COHERENCE[measure].coherent ? "Yes" : "No"}</Stat>
            </div>
            <ul className="axiom-list">
              {AXIOM_ROWS.map(row => {
                const general = COHERENCE[measure][row.key];
                const live = checks[row.key].holds;
                return <li key={row.key} className={general ? "pass" : "fail"}>
                  <span className="axiom-mark" aria-hidden="true">{general ? "✓" : "✗"}</span>
                  <div><b>{row.name}</b> <span className="axiom-formula">{row.formula}</span>
                    <p>{row.plain}</p>
                    <p className="axiom-numbers">On this book: {row.numbers(checks[row.key])} — {live ? "holds here" : "fails here"}.</p>
                  </div>
                </li>;
              })}
            </ul>
            <p className="interpretation">{measure === "var"
              ? "VaR passes three axioms and fails the one that makes capital decentralisable: with subadditivity, a supervisor can split a capital budget across desks and know the total covers the joint book. Without it, splitting the firm is a capital arbitrage."
              : `${MEASURES[measure].label} satisfies all four axioms, so it is coherent: capital can be allocated across desks, mergers never raise the total, and adding cash reduces the requirement dollar for dollar.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Acceptance sets, scenarios, spectra</h3>
          <div className="equations">
            <p>Acceptance set: A<sub>ρ</sub> = {"{ X : ρ(X) ≤ 0 }"},&nbsp; ρ(X) = inf {"{ m : X + m ∈ A }"}</p>
            <p>Dual representation: ρ(X) = sup<sub>Q ∈ 𝒬</sub> E<sub>Q</sub>[−X]</p>
          </div>
          <p>The paper starts from acceptance sets — sets of future net worths a regulator deems acceptable — and shows the axioms on ρ correspond to convexity, cone and monotonicity properties of A<sub>ρ</sub>; capital is the cash needed to reach the set. Proposition 4.1 then gives the dual representation: ρ is coherent if and only if it is a worst-case expected loss over a family 𝒬 of probability measures, the “generalized scenarios”. Every coherent measure is scenario-based, and VaR's failure is visible here too — no family of scenarios can reproduce a quantile. A later refinement (Acerbi's spectral measures, after 1999) restricts to law-invariant measures: ρ averages quantiles VaR<sub>u</sub> against a non-decreasing weight function. ES is the step weight, 1/(1−α) on u ≥ α; VaR is the degenerate weight concentrated at one u, blind to everything beyond it.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>Two desks, one quantile</h2>
          <p className="small">Each of two desks holds a bond with 4% default risk and $100 loss. The regulator charges 95% VaR. What happens to total required capital if the desks merge into one book (independent defaults)?</p></div>
        <div>
          <div className="answers">
            {["It falls — diversification", "It stays at $0", "It rises from $0 to $100"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 2
            ? "Right. Standalone VaR is $0 each; combined, P(at least one default) = 7.84% > 5%, so VaR jumps to $100. Subadditivity fails — exactly what coherence rules out. ES would fall from $160 to $103.20."
            : "Not quite. Each standalone 95% VaR is $0, but combined P(at least one default) = 7.84% crosses the 5% tail, so merged VaR is $100. VaR charges more for the diversified book."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Coherent risk measure</dt><dd>Satisfies translation invariance, subadditivity, positive homogeneity and monotonicity.</dd></div>
        <div><dt>Value at Risk</dt><dd>A loss quantile: the loss exceeded with probability 1−α. Silent about how bad exceedances are.</dd></div>
        <div><dt>Expected Shortfall</dt><dd>The average loss in the worst 1−α of outcomes; the coherent repair of VaR.</dd></div>
        <div><dt>Acceptance set</dt><dd>Future net worths deemed acceptable; required capital is the cash needed to reach the set.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="artzner-1999-coherent-risk" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
