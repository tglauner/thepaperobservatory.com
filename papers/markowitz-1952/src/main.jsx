import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import {
  ASSETS, covarianceMatrix, isPositiveSemidefinite,
  minVariancePortfolio, globalMinVariance, efficientFrontier,
  frontierConstants, tangencyPortfolio, capitalAllocation,
  equalWeightVariance, diversificationFloor, diversificationRatio,
  symmetricEigenvalues,
} from "./lib/markowitz.js";
import "./styles.css";

const storageKey = "markowitz-1952-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }
const pct = (x, digits = 1) => x === null || x === undefined || !Number.isFinite(x) ? "—" : `${(x * 100).toFixed(digits)}%`;
const MU = ASSETS.map(a => a.mu);
const BAR_CLASSES = ["", "blue-bar", "rust-bar"];

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label>
    <input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children }) { return <div className="stat"><span>{label}</span><strong>{children}</strong></div>; }
function Heading({ number, title, children }) {
  return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>;
}
function Weights({ weights, label }) {
  return <div className="weights" aria-label={label}>
    {ASSETS.map((asset, i) => <div className="weight-row" key={asset.name}>
      <span>{asset.name}</span>
      <span className="bar"><i className={BAR_CLASSES[i]} style={{ width: `${Math.min(Math.max(weights[i], 0), 1) * 100}%` }} /></span>
      <output>{pct(weights[i])}</output>
    </div>)}
  </div>;
}

// Risk-return plane: x = volatility sigma, y = expected return E.
// Markowitz plotted V against E; sigma is the same information on a scale
// where the capital allocation line is straight.
function FrontierChart({ frontier, assets, markers, calLine, title, desc }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const xMax = Math.max(0.26, ...assets.map(a => a.vol), ...markers.map(m => m.vol)) * 1.05;
  const yMin = Math.min(0, ...markers.map(m => m.mean));
  const yMax = Math.max(0.16, ...markers.map(m => m.mean)) * 1.05;
  const x = v => box.l + (v / xMax) * (box.r - box.l);
  const y = v => box.b - ((v - yMin) / (yMax - yMin)) * (box.b - box.t);
  const path = pts => pts.map((p, i) => `${i ? "L" : "M"}${x(p.vol).toFixed(1)},${y(p.mean).toFixed(1)}`).join(" ");
  const xTicks = [0, 0.05, 0.10, 0.15, 0.20, 0.25].filter(v => v <= xMax);
  const yTicks = [0, 0.04, 0.08, 0.12, 0.16].filter(v => v >= yMin && v <= yMax);
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="fc-title fc-desc">
    <title id="fc-title">{title}</title><desc id="fc-desc">{desc}</desc>
    {xTicks.map(v => <g key={`x${v}`}><line className="grid" x1={x(v)} x2={x(v)} y1={box.t} y2={box.b} />
      <text x={x(v)} y="285" textAnchor="middle">{pct(v, 0)}</text></g>)}
    {yTicks.map(v => <g key={`y${v}`}><line className="grid" x1={box.l} x2={box.r} y1={y(v)} y2={y(v)} />
      <text x={box.l - 10} y={y(v) + 4} textAnchor="end">{pct(v, 0)}</text></g>)}
    {calLine && <path className="plot blue dashed" d={path(calLine)} />}
    <path className="plot teal" d={path(frontier)} />
    {assets.map((a, i) => <g key={a.name}>
      <circle cx={x(a.vol)} cy={y(a.mean)} r="5" className="chart-dot" />
      <text x={x(a.vol) + 10} y={y(a.mean) + 4}>{a.name}</text>
      <title>{`${a.name}: E ${pct(a.mean)}, sigma ${pct(a.vol)}`}</title>
    </g>)}
    {markers.map(m => <g key={m.label}>
      <circle cx={x(m.vol)} cy={y(m.mean)} r="7" fill="none" stroke="#b04a2f" strokeWidth="3" />
      <text x={x(m.vol) + 12} y={y(m.mean) - 8}>{m.label}</text>
    </g>)}
    <text x="374" y="312" textAnchor="middle">Volatility σ (risk)</text>
    <text x={box.l} y="14">Expected return E</text>
  </svg><figcaption><div className="legend">
    <span><i className="teal" />Efficient frontier (minimum variance at each E)</span>
    {calLine && <span><i className="blue dashed" />Capital allocation line</span>}
    <span>○ single assets · ◎ marked portfolios</span>
  </div></figcaption></figure>;
}

function DiversificationChart({ vol, rho, n }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = k => box.l + (Math.log(k) / Math.log(100)) * (box.r - box.l);
  const yMax = vol * 1.1;
  const y = v => box.b - (v / yMax) * (box.b - box.t);
  const pts = Array.from({ length: 60 }, (_, i) => {
    const k = Math.exp((i / 59) * Math.log(100));
    return `${i ? "L" : "M"}${x(k).toFixed(1)},${y(Math.sqrt(equalWeightVariance(k, vol, rho))).toFixed(1)}`;
  }).join(" ");
  const floor = diversificationFloor(vol, rho);
  const current = Math.sqrt(equalWeightVariance(n, vol, rho));
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby="dc-title dc-desc">
    <title id="dc-title">Volatility against number of assets</title>
    <desc id="dc-desc">{`Equal-weighted volatility falls toward a floor of ${pct(floor)} set by correlation; at ${n} assets it is ${pct(current)}.`}</desc>
    {[1, 2, 5, 10, 20, 50, 100].map(k => <g key={k}>
      <line className="grid" x1={x(k)} x2={x(k)} y1={box.t} y2={box.b} />
      <text x={x(k)} y="285" textAnchor="middle">{k}</text></g>)}
    {[0, 0.25, 0.5, 0.75, 1].map(f => <g key={f}>
      <line className="grid" x1={box.l} x2={box.r} y1={y(f * vol)} y2={y(f * vol)} />
      <text x={box.l - 10} y={y(f * vol) + 4} textAnchor="end">{pct(f * vol, 0)}</text></g>)}
    <line className="marker" x1={box.l} x2={box.r} y1={y(floor)} y2={y(floor)} />
    <path className="plot teal" d={pts} />
    <circle cx={x(n)} cy={y(current)} r="7" fill="none" stroke="#b04a2f" strokeWidth="3" />
    <text x={Math.min(x(n) + 12, 600)} y={y(current) - 10}>{`n = ${n}: σ ${pct(current)}`}</text>
    <text x={box.r} y={y(floor) - 8} textAnchor="end">{`floor √ρ·σ = ${pct(floor)}`}</text>
    <text x="374" y="312" textAnchor="middle">Number of assets n (log scale)</text>
    <text x={box.l} y="14">Portfolio volatility</text>
  </svg><figcaption><p>Equal weights, every asset volatility σ, every pairwise correlation ρ. The curve is σ√(ρ + (1−ρ)/n): diversification kills the second term and cannot touch the first.</p></figcaption></figure>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [vols, setVols] = useState([0.10, 0.16, 0.24]);
  const [corrs, setCorrs] = useState([0.3, 0.1, 0.5]); // rho_DB, rho_DG, rho_BG
  const [target, setTarget] = useState(0.10);
  const [riskFree, setRiskFree] = useState(0.03);
  const [leverage, setLeverage] = useState(1);
  const [divN, setDivN] = useState(20);
  const [divRho, setDivRho] = useState(0.3);
  const [divVol, setDivVol] = useState(0.20);
  const [answer, setAnswer] = useState(null);

  const Sigma = useMemo(() => covarianceMatrix(vols, corrs), [vols, corrs]);
  const valid = isPositiveSemidefinite(Sigma);
  const frontier = useMemo(() => valid ? efficientFrontier(MU, Sigma, { points: 49 }) : [], [Sigma, valid]);
  const gmv = valid ? globalMinVariance(MU, Sigma) : null;
  const selected = valid ? minVariancePortfolio(MU, Sigma, target) : null;
  const tangency = valid ? tangencyPortfolio(MU, Sigma, riskFree) : null;
  const levered = tangency ? capitalAllocation(riskFree, tangency, leverage) : null;
  const constants = valid ? frontierConstants(MU, Sigma) : null;
  const eigenvalues = valid ? symmetricEigenvalues(Sigma) : [];
  const assetPoints = ASSETS.map((a, i) => ({ name: a.name, mean: a.mu, vol: vols[i] }));
  const setVol = (i, v) => setVols(prev => prev.map((x, j) => j === i ? v : x));
  const setCorr = (i, v) => setCorrs(prev => prev.map((x, j) => j === i ? v : x));
  const setDepth = next => { setAdvanced(next); try { localStorage.setItem(storageKey, next ? "advanced" : "foundation"); } catch { /* private mode */ } };
  const divCurrent = Math.sqrt(equalWeightVariance(divN, divVol, divRho));

  return <>
    <a className="skip-link" href="#frontier">Skip to the experiments</a>
    <ObservatoryNav slug="markowitz-1952" />
    <main className="hw-main">
      <header className="hero">
        <p className="eyebrow">THE PORTFOLIO OBSERVATORY · 1952</p>
        <div className="hero-top"><span>HARRY MARKOWITZ</span></div>
        <h1>Diversify.<br /><em>Don’t just pick winners.</em></h1>
        <div className="hero-bottom">
          <div>
            <p className="lede">Maximising expected return puts everything in one security — a rule Markowitz rejected because it never explains diversification. Treat expected return as desirable and variance as undesirable, and the right portfolios form a frontier you can compute. Move the correlations and watch it bend.</p>
            <p className="source-line">Harry Markowitz, “Portfolio Selection”, <em>The Journal of Finance</em> 7(1), March 1952, pp. 77–91.<br />
            <a href="https://doi.org/10.1111/j.1540-6261.1952.tb01525.x">Original source (DOI) ↗</a> · <a href="https://traders.berkeley.edu/papers/Markowitz.pdf">Free source PDF (Berkeley) ↗</a> · <a href="/">Return to the paper library</a></p>
          </div>
          <div className="hero-seal" aria-hidden="true"><span>EXPECTED RETURN</span><b>E–V</b><span>VARIANCE</span></div>
        </div>
        <div className="chapter-row">
          <nav aria-label="Experiments">
            <a href="#frontier">01 · Efficient frontier</a>
            <a href="#tangency">02 · Tangency portfolio</a>
            <a href="#diversification">03 · Diversification collapse</a>
          </nav>
          <div className="depth" role="group" aria-label="Reading depth">
            <button type="button" aria-pressed={!advanced} onClick={() => setDepth(false)}>Foundation</button>
            <button type="button" aria-pressed={advanced} onClick={() => setDepth(true)}>Advanced</button>
          </div>
        </div>
        <div className="assumptions"><b>Beliefs in, portfolios out.</b><span>Three illustrative assets with fixed expected returns (6% / 10% / 14%); you control volatilities and correlations. No short sales and weights sum to one, exactly Markowitz’s constraints. The numbers are a reconstruction, not the paper’s — the paper argues geometrically and calibrates nothing.</span></div>
      </header>

      <section id="frontier" className="lab">
        <Heading number="01" title="The efficient frontier.">For each expected return, one portfolio has the least variance. Those portfolios — and no others — are efficient. Raise the correlations and the frontier retreats to higher risk: covariance, not individual volatility, is what diversification spends.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">BELIEFS: VOLATILITIES</p>
            {ASSETS.map((asset, i) => <Slider key={asset.name} id={`vol-${i}`} label={`${asset.name} σ (E ${pct(asset.mu, 0)})`}
              value={vols[i]} min={0.04} max={0.40} step={0.01} display={v => pct(v, 0)} onChange={v => setVol(i, v)} />)}
            <p className="eyebrow">BELIEFS: CORRELATIONS</p>
            <Slider id="rho-db" label="ρ Defensive–Balanced" value={corrs[0]} min={-0.5} max={0.95} step={0.05} display={v => v.toFixed(2)} onChange={v => setCorr(0, v)} />
            <Slider id="rho-dg" label="ρ Defensive–Growth" value={corrs[1]} min={-0.5} max={0.95} step={0.05} display={v => v.toFixed(2)} onChange={v => setCorr(1, v)} />
            <Slider id="rho-bg" label="ρ Balanced–Growth" value={corrs[2]} min={-0.5} max={0.95} step={0.05} display={v => v.toFixed(2)} onChange={v => setCorr(2, v)} />
            <p className="eyebrow">YOUR TARGET</p>
            <Slider id="target" label="Target expected return" value={target} min={0.06} max={0.14} step={0.001} display={v => pct(v)} onChange={setTarget} />
            <p className="small">Weights X<sub>i</sub> ≥ 0, ΣX<sub>i</sub> = 1. E = ΣX<sub>i</sub>μ<sub>i</sub>, V = Σ<sub>i</sub>Σ<sub>j</sub>X<sub>i</sub>X<sub>j</sub>σ<sub>ij</sub>.</p>
          </aside>
          <div className="panel">
            {!valid && <p className="warn"><b>Impossible beliefs.</b> These three correlations cannot occur together — no covariance matrix has them (the matrix is not positive semidefinite). Pairwise |ρ| ≤ 1 is not enough for three assets. Adjust a correlation to continue.</p>}
            {valid && gmv && selected && <>
              <div className="stats">
                <Stat label="MIN-VARIANCE PORTFOLIO">{pct(gmv.vol)} σ at E {pct(gmv.mean)}</Stat>
                <Stat label="AT YOUR TARGET">{pct(selected.vol)} σ</Stat>
                <Stat label="DIVERSIFICATION RATIO">{diversificationRatio(selected.weights, vols, Sigma)?.toFixed(2)}×</Stat>
              </div>
              <FrontierChart frontier={frontier} assets={assetPoints}
                markers={[{ label: "min variance", ...gmv }, { label: "your target", ...selected }]}
                title="Efficient frontier for three assets"
                desc={`Frontier from minimum variance ${pct(gmv.vol)} at expected return ${pct(gmv.mean)} to the Growth asset. Your target portfolio has volatility ${pct(selected.vol)}.`} />
              <Weights weights={selected.weights} label="Weights of the minimum-variance portfolio at your target" />
              <p className="interpretation">{target < gmv.mean - 1e-9
                ? `Your target sits on the inefficient lower branch: the minimum-variance portfolio delivers higher expected return (${pct(gmv.mean)}) at lower risk (${pct(gmv.vol)}). Markowitz discards this branch outright.`
                : `At E = ${pct(target)} no long-only portfolio is less volatile than ${pct(selected.vol)}. ${selected.weights.some(w => w < 1e-9) ? "One asset has dropped out entirely — a corner of the frontier, where the set of held assets changes." : "All three assets are held: the frontier is using every covariance you gave it."} Push all correlations toward 1 and the frontier collapses onto the single assets — diversification with nothing to diversify.`}</p>
            </>}
          </div>
        </div>
        {advanced && valid && selected && <div className="advanced"><h3>The frontier is a quadratic program</h3>
          <div className="equations">
            <p>min<sub>w</sub> wᵀΣw &nbsp;s.t.&nbsp; 1ᵀw = 1, &nbsp;μᵀw = E*, &nbsp;w ≥ 0</p>
            <p>KKT: 2Σw − λ1 − νμ − η = 0, &nbsp;η ≥ 0, &nbsp;η<sub>i</sub>w<sub>i</sub> = 0</p>
          </div>
          <p>At your target the multipliers are λ = {selected.lambda?.toFixed(4)} and ν = {selected.nu?.toFixed(4)}; held assets are {selected.support.map(i => ASSETS[i].name).join(", ") || "none"}. On the held set η = 0 and the KKT system is linear — that is how this page solves the QP exactly, by enumerating supports (faces of the simplex) rather than iterating. ν is the shadow price of return: dV*/dE* = ν, the marginal variance you must accept per unit of extra expected return. Where an asset’s η hits zero it enters or leaves the portfolio — Markowitz’s geometric “critical line” turning at a corner portfolio (pp. 84–88, the 3- and 4-security cases). Σ here is positive definite with eigenvalues {eigenvalues.map(v => v.toFixed(4)).join(", ")}, so the QP is strictly convex and the efficient portfolio at each E* is unique.</p></div>}
      </section>

      <section id="tangency" className="lab">
        <Heading number="02" title="One risky portfolio for everyone.">Add a risk-free asset and the best trade-off is a single point: the tangency portfolio, where a line from the risk-free rate touches the frontier. Everyone holds that portfolio; only the mix with cash differs. This step is Tobin’s (1958), built directly on Markowitz.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">RISK-FREE ASSET</p>
            <Slider id="rf" label="Risk-free rate r_f" value={riskFree} min={0} max={0.08} step={0.0025} display={v => pct(v, 2)} onChange={setRiskFree} />
            <Slider id="lev" label="Fraction in tangency portfolio" value={leverage} min={0} max={2} step={0.05} display={v => `${v.toFixed(2)}×`} onChange={setLeverage} />
            <p className="small">Above 1× you borrow at r<sub>f</sub> to lever the tangency portfolio. Beliefs (σ, ρ) follow Experiment 01.</p>
          </aside>
          <div className="panel">
            {!valid && <p className="warn"><b>Impossible beliefs.</b> Fix the correlations in Experiment 01 — there is no frontier to be tangent to.</p>}
            {valid && tangency && levered && <>
              <div className="stats">
                <Stat label="TANGENCY E / σ">{pct(tangency.mean)} / {pct(tangency.vol)}</Stat>
                <Stat label="SHARPE RATIO">{tangency.sharpe.toFixed(2)}</Stat>
                <Stat label="YOUR MIX E / σ">{pct(levered.mean)} / {pct(levered.vol)}</Stat>
              </div>
              <FrontierChart frontier={frontier} assets={assetPoints}
                calLine={[{ mean: riskFree, vol: 0 }, { mean: capitalAllocation(riskFree, tangency, 2).mean, vol: capitalAllocation(riskFree, tangency, 2).vol }]}
                markers={[{ label: "tangency", ...tangency }, ...(leverage !== 1 ? [{ label: "your mix", ...levered }] : [])]}
                title="Tangency portfolio and capital allocation line"
                desc={`The capital allocation line from the risk-free rate ${pct(riskFree, 2)} touches the frontier at the tangency portfolio, expected return ${pct(tangency.mean)}, volatility ${pct(tangency.vol)}, Sharpe ratio ${tangency.sharpe.toFixed(2)}.`} />
              <Weights weights={tangency.weights} label="Tangency portfolio weights" />
              <p className="interpretation">Every point on the dashed line has the same Sharpe ratio, {tangency.sharpe.toFixed(2)} — cash plus tangency beats every other frontier portfolio per unit of risk. Raise r<sub>f</sub> toward the Defensive return and the tangency portfolio rotates away from low-return assets; the frontier itself does not move, because Markowitz’s E–V set knows nothing about cash.</p>
            </>}
          </div>
        </div>
        {advanced && valid && constants && <div className="advanced"><h3>Two-fund separation, algebraically</h3>
          <div className="equations">
            <p>w<sub>tangency</sub> ∝ Σ<sup>−1</sup>(μ − r<sub>f</sub>1)</p>
            <p>Unconstrained frontier: V(E) = (A·E² − 2B·E + C)/D</p>
            <p>A = {constants.A.toFixed(1)}, B = {constants.B.toFixed(2)}, C = {constants.C.toFixed(3)}, D = AC − B² = {constants.D.toFixed(2)}</p>
          </div>
          <p>With short sales allowed the frontier is a hyperbola and w(E) is affine in E, so any efficient portfolio is a combination of any two others — two-fund separation without cash. Tobin’s version fixes one fund as the risk-free asset; the other is the tangency portfolio above, normalised from Σ<sup>−1</sup>(μ − r<sub>f</sub>1). The long-only constraint w ≥ 0 breaks the clean hyperbola into the piecewise curve of Experiment 01: separation then holds only between adjacent corner portfolios. Markowitz (1952) has no risk-free asset and no Sharpe ratio — both arrive with Tobin (1958) and Sharpe (1966); what Markowitz supplied is the frontier they stand on.</p></div>}
      </section>

      <section id="diversification" className="lab">
        <Heading number="03" title="Diversification, and its collapse.">Hold n assets in equal weights. Volatility falls fast, then stalls at a floor set entirely by correlation. At ρ = 1 the benefit collapses completely: a hundred assets are one asset repeated.</Heading>
        <div className="experiment">
          <aside className="controls">
            <p className="eyebrow">EQUAL-WEIGHT PORTFOLIO</p>
            <Slider id="div-n" label="Number of assets n" value={divN} min={1} max={100} step={1} display={v => `${v}`} onChange={setDivN} />
            <Slider id="div-rho" label="Common correlation ρ" value={divRho} min={0} max={1} step={0.05} display={v => v.toFixed(2)} onChange={setDivRho} />
            <Slider id="div-vol" label="Each asset’s σ" value={divVol} min={0.05} max={0.40} step={0.01} display={v => pct(v, 0)} onChange={setDivVol} />
            <p className="small">Identical assets, identical pairwise correlations — the cleanest case of Markowitz’s warning that intercorrelated securities keep their variance.</p>
          </aside>
          <div className="panel">
            <div className="stats">
              <Stat label="PORTFOLIO σ">{pct(divCurrent)}</Stat>
              <Stat label="FLOOR √ρ·σ">{pct(diversificationFloor(divVol, divRho))}</Stat>
              <Stat label="RISK REMOVED">{pct(1 - divCurrent / divVol, 0)}</Stat>
            </div>
            <DiversificationChart vol={divVol} rho={divRho} n={divN} />
            <p className="interpretation">{divRho >= 0.999
              ? "ρ = 1: the curve is flat. Perfectly correlated assets are the same bet in different wrappers, and no count of them diversifies anything."
              : `At n = ${divN} you have removed ${pct(1 - divCurrent / divVol, 0)} of the single-asset volatility; infinitely many assets would remove ${pct(1 - Math.sqrt(divRho), 0)}. Most of the gain arrives by n ≈ 20 — the rest is the correlation floor, which only lower ρ, not more assets, can move.`}</p>
          </div>
        </div>
        {advanced && <div className="advanced"><h3>Covariance geometry</h3>
          <div className="equations">
            <p>V<sub>n</sub> = σ²[ρ + (1 − ρ)/n] &nbsp;→&nbsp; ρσ² as n → ∞</p>
            <p>Σ = σ²[(1 − ρ)I + ρ11ᵀ]: eigenvalues σ²(1 − ρ) (×n−1) and σ²(1 + (n−1)ρ)</p>
          </div>
          <p>The equicorrelated covariance matrix has one large eigenvalue along the market direction 1 — the common factor every asset shares — and n−1 small ones orthogonal to it. Equal weighting puts all weight on the large axis, scaled by 1/n², which is exactly the ρσ² floor; the diversifiable part lives in the orthogonal subspace and averages away. Geometrically, level sets of wᵀΣw are ellipsoids whose axes are Σ’s eigenvectors: diversification is choosing w along the short axes. As ρ → 1 the short axes shrink to zero and Σ becomes singular — one factor, no hedge, the collapse above. The same geometry explains Experiment 01’s impossible correlations: Σ must lie in the positive-semidefinite cone, a constraint no pair of sliders can see on its own.</p></div>}
      </section>

      <section className="knowledge">
        <div><p className="eyebrow">CHECK YOURSELF</p><h2>100 assets, ρ = 1?</h2>
          <p className="small">Each asset has volatility 20% and every pair is perfectly correlated. You hold all 100 in equal weights. Portfolio volatility?</p></div>
        <div>
          <div className="answers">
            {["2% — risk divides by √100", "20% — no diversification at all", "0% — risks cancel"].map((text, i) =>
              <button key={text} type="button" aria-pressed={answer === i} onClick={() => setAnswer(i)}>{text}</button>)}
          </div>
          {answer !== null && <p className="answer-feedback">{answer === 1
            ? "Right. V = σ²[ρ + (1−ρ)/n] = σ² at ρ = 1 for every n. Diversification spends correlation; with none to spend, 100 assets are one bet."
            : "Not quite. V = σ²[ρ + (1−ρ)/n]; at ρ = 1 this is σ² whatever n is. The √n rule needs ρ = 0."}</p>}
        </div>
      </section>

      <section className="glossary"><dl>
        <div><dt>Efficient portfolio</dt><dd>Minimum variance for its expected return (equivalently maximum expected return for its variance). The E–V rule keeps only these.</dd></div>
        <div><dt>Covariance σ<sub>ij</sub></dt><dd>How two returns move together; σ<sub>ij</sub> = ρ<sub>ij</sub>σ<sub>i</sub>σ<sub>j</sub>. Portfolio variance is built from covariances, not volatilities alone.</dd></div>
        <div><dt>Tangency portfolio</dt><dd>The risky portfolio maximising the Sharpe ratio (E − r<sub>f</sub>)/σ; where the capital allocation line touches the frontier. Tobin (1958), on Markowitz’s frontier.</dd></div>
        <div><dt>Corner portfolio</dt><dd>A frontier portfolio where an asset enters or leaves the held set; between corners the frontier is one smooth arc.</dd></div>
      </dl></section>
    </main>
    <PaperContinuation slug="markowitz-1952" />
  </>;
}

createRoot(document.getElementById("root")).render(<App />);
