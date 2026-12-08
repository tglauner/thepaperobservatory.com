import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { ObservatoryNav, PaperContinuation } from "../../../shared/ObservatoryShell.jsx";
import {
  cdsValuation, binaryCdsValuation, bondImpliedHazard, workedExample,
  equation12Estimate, paperCaseA,
} from "./lib/cds.js";
import "./styles.css";

const DEFAULTS = { hazard: 0.027, recovery: 0.30, maturity: 5, rate: 0.05 };
const RECOVERY_DEFAULT = 0.30;
const DEAL_DEFAULTS = { notional: 100_000_000, spread: 0.009, defaultTime: 3.5, postDefaultPrice: 35 };
const BOND = { treasuryYield: 0.05, corporateYield: 0.055, maturity: 5 };
const per100 = x => `$${x.toFixed(2)}`;
const bp = x => `${(x * 10000).toFixed(1)} bp`;
const pct = (x, digits = 2) => `${(x * 100).toFixed(digits)}%`;
const money = x => `$${Math.round(x).toLocaleString("en-US")}`;
const source = page => `https://archive.nyu.edu/bitstream/2451/26688/2/FIN-00-021.pdf#page=${page}`;
const storageKey = "hull-white-2000-cds-observatory:depth";
function readDepth() { try { return localStorage.getItem(storageKey) === "advanced"; } catch { return false; } }

function Slider({ id, label, value, min, max, step, display, onChange }) {
  return <div className="control"><label htmlFor={id}>{label}<output htmlFor={id}>{display(value)}</output></label><input id={id} type="range" min={min} max={max} step={step} value={value} aria-valuetext={display(value)} onChange={e => onChange(Number(e.target.value))} /></div>;
}
function Stat({ label, children, id }) { return <div className="stat"><span>{label}</span><strong id={id}>{children}</strong></div>; }
function Heading({ number, title, children }) { return <div className="section-heading"><div><p className="eyebrow">EXPERIMENT {number}</p><h2>{title}</h2></div><p>{children}</p></div>; }

function Chart({ id, title, description, lines, xMax, yMin = 0, yMax, xLabel, yLabel, marker }) {
  const box = { l: 58, r: 690, t: 28, b: 265 };
  const x = v => box.l + v / xMax * (box.r - box.l);
  const y = v => box.b - (v - yMin) / (yMax - yMin) * (box.b - box.t);
  return <figure className="chart"><svg viewBox="0 0 720 320" role="img" aria-labelledby={`${id}-title ${id}-desc`}>
    <title id={`${id}-title`}>{title}</title><desc id={`${id}-desc`}>{description}</desc>
    <defs><clipPath id={`${id}-clip`}><rect x={box.l} y={box.t} width={box.r - box.l} height={box.b - box.t} /></clipPath></defs>
    {[0, 1, 2, 3, 4].map(i => { const value = yMin + (yMax - yMin) * i / 4; return <g key={i}><line className="grid" x1={box.l} x2={box.r} y1={y(value)} y2={y(value)} /><text x={box.l - 10} y={y(value) + 4} textAnchor="end">{Math.abs(value) < 0.005 ? '0' : value.toFixed(yMax - yMin < 10 ? 1 : 0)}</text></g>; })}
    {[0, 1, 2, 3, 4].map(i => <text key={i} x={x(xMax * i / 4)} y="285" textAnchor="middle">{(xMax * i / 4).toFixed(xMax <= 5 ? 2 : 0)}</text>)}
    <text x={box.l} y="14">{yLabel}</text><text x="374" y="312" textAnchor="middle">{xLabel}</text>
    <g clipPath={`url(#${id}-clip)`}>
      {yMin < 0 && <line className="zero-line" x1={box.l} x2={box.r} y1={y(0)} y2={y(0)} />}
      {marker && <line className="marker" x1={x(marker.x)} x2={x(marker.x)} y1={box.t} y2={box.b} />}
      {lines.map(line => <path key={line.label} className={`plot ${line.className}`} d={line.values.map(([a, b], i) => `${i ? 'L' : 'M'}${x(a).toFixed(2)},${y(b).toFixed(2)}`).join(' ')} />)}
      {marker?.y !== undefined && <circle cx={x(marker.x)} cy={y(marker.y)} r="5" className="chart-dot" />}
    </g>
  </svg><figcaption><div className="legend">{lines.map(line => <span key={line.label}><i className={line.className} />{line.label}</span>)}</div><p>{description}</p></figcaption></figure>;
}

function BalanceLab({ advanced }) {
  const [parameters, setParameters] = useState({ ...DEFAULTS });
  const value = cdsValuation({ ...parameters, frequency: 4 });
  const update = key => next => setParameters(p => ({ ...p, [key]: next }));
  const hazards = Array.from({ length: 101 }, (_, i) => i * 0.001);
  const lines = [
    { label: 'Par spread', className: 'teal', values: hazards.map(h => [h, cdsValuation({ ...parameters, hazard: h, frequency: 4 }).spread * 10000]) },
    { label: 'λ (1 − R) approximation', className: 'rust dashed', values: hazards.map(h => [h, h * (1 - parameters.recovery) * 10000]) },
  ];
  const spreadAt10 = cdsValuation({ ...parameters, hazard: 0.1, frequency: 4 }).spread * 10000;
  const offMarket = (value.protectionLeg - 0.01 * value.riskyAnnuity) * 100;
  return <section id="balance" className="lab"><Heading number="01" title="Two legs, one price.">A CDS buyer pays a premium; the seller pays if the reference entity defaults. Move the inputs. The par spread is the annual premium that makes the two legs worth the same today.</Heading>
    <div className="experiment"><aside className="controls">
      <p className="eyebrow">PER $100 NOTIONAL · QUARTERLY PREMIUMS</p>
      <Slider id="hazard" label="Hazard rate λ" value={parameters.hazard} min={0} max={0.1} step={0.001} display={x => pct(x, 1)} onChange={update('hazard')} />
      <Slider id="recovery" label="Expected recovery R" value={parameters.recovery} min={0} max={0.8} step={0.01} display={pct} onChange={update('recovery')} />
      <Slider id="maturity" label="Maturity T" value={parameters.maturity} min={0.25} max={10} step={0.25} display={x => `${x.toFixed(2)} years`} onChange={update('maturity')} />
      <Slider id="rate" label="Risk-free rate r" value={parameters.rate} min={0} max={0.1} step={0.005} display={x => pct(x, 1)} onChange={update('rate')} />
      <button onClick={() => setParameters({ ...DEFAULTS })}>Reset balance</button><p className="small">Constant hazard rate, flat risk-free rate, quarterly premiums with accrual on default. The payoff on default is (1 − R) per unit of notional; accrued interest on the reference obligation is set to zero here — the paper's Case A in Advanced keeps it.</p>
    </aside><div className="panel"><div className="stats" aria-live="polite"><Stat label="PAR SPREAD" id="par-spread">{bp(value.spread)}</Stat><Stat label="PREMIUM LEG PV · AT PAR" id="premium-leg">{per100(value.premiumLegAtPar * 100)}</Stat><Stat label="PROTECTION LEG PV" id="protection-leg">{per100(value.protectionLeg * 100)}</Stat></div>
      <Chart id="spread-chart" title="Par spread versus hazard rate" description={`At a hazard rate of ${pct(parameters.hazard, 1)} per year and recovery ${pct(parameters.recovery)}, the par spread is ${bp(value.spread)}. The dashed line is the flat-curve approximation λ(1 − R); quarterly payments and discounting put the exact spread a little above it.`} lines={lines} xMax={0.1} yMax={Math.max(50, spreadAt10 * 1.1)} xLabel="Hazard rate λ (per year)" yLabel="Par spread (bp per year)" marker={{ x: parameters.hazard, y: value.spread * 10000 }} />
      <div className="replication"><span>THE BALANCE</span><p><b>{per100(value.protectionLeg * 100)} of expected protection</b> = <b>{per100(value.protectionLeg * 100)} of premiums at {bp(value.spread)}</b></p><small>Both legs are present values per $100 of notional. The survival probability to maturity is {pct(value.survival)}; the risk-neutral default probability is {pct(value.defaultProbability)}. Displayed values are rounded.</small></div>
      <p className="interpretation">{offMarket >= 0 ? `If the market premium were fixed at 100 bp instead, the buyer would gain ${per100(offMarket)} per $100 of notional: the protection is worth more than those premiums.` : `If the market premium were fixed at 100 bp instead, the buyer would lose ${per100(-offMarket)} per $100 of notional: the protection is worth less than those premiums.`} That gap is the value of an off-market CDS. <a href={source(13)}>Paper equation (9), p. 13 ↗</a></p>
    </div></div>
    {advanced && <AdvancedBalance parameters={parameters} />}
  </section>;
}

function AdvancedBalance({ parameters }) {
  const caseA = useMemo(() => paperCaseA(), []);
  const eq12 = equation12Estimate({ parYieldSpread: 0.02, recovery: 0.3, avgAccrualReference: 0.025, avgAccrualPar: 0.0175 });
  return <div className="advanced"><h3>The paper's own numbers, recomputed</h3><div className="equations"><p>s = ∫₀<sup>T</sup> [1 − R̂ − A(t)R̂] q(t) v(t) dt &nbsp;/&nbsp; [ ∫₀<sup>T</sup> q(t)[u(t) + e(t)] dt + π u(T) ] &nbsp; · &nbsp; equation (9)</p><p>s ≈ s* · (1 − R̂ − aR̂) / [(1 − R̂)(1 + a*)] &nbsp; · &nbsp; equation (12)</p></div><p>Case A in the paper: a five-year CDS with semiannual premiums on a reference obligation paying a 10% semiannual coupon, recovery 30%, default densities bootstrapped from the Table 2 bonds. Recomputing equation (9) from the paper's Table 2 inputs gives <b>{pct(caseA.spread)}</b>; the paper reports 1.944%. The equation (12) shortcut gives <b>{pct(eq12)}</b>; the paper reports 1.945%. Reconstructed default densities (claim = face value plus accrued interest): {caseA.densities.map(q => pct(q)).join(", ")} per year — the paper's Table 3 prints 2.19%, 2.42%, 2.64%, 2.85%, 3.05%. Agreement is within 0.01 percentage points; the residual is the paper's own rounding and numerical integration. <a href={source(14)}>Case A, pp. 13–14 ↗</a></p><p>At your current settings the flat-curve approximation λ(1 − R) is {bp(parameters.hazard * (1 - parameters.recovery))} against an exact par spread of {bp(cdsValuation({ ...parameters, frequency: 4 }).spread)}. The gap is the quarterly-payment timing and discounting the approximation ignores. With a non-flat Treasury curve or very high yields the no-arbitrage shortcut in equation (12) breaks down — the paper's Case D puts the shortcut at 40% against a true spread of 29.98%. <a href={source(18)}>Cases B–D, pp. 17–18 ↗</a></p></div>;
}

function RecoveryLab({ advanced }) {
  const [recovery, setRecovery] = useState(RECOVERY_DEFAULT);
  const implied = bondImpliedHazard({ ...BOND, recovery });
  const vanilla = cdsValuation({ hazard: implied.hazard, recovery, maturity: 5, rate: 0.05, frequency: 4 });
  const binary = binaryCdsValuation({ hazard: implied.hazard, recovery, maturity: 5, rate: 0.05, frequency: 4 });
  const recoveries = Array.from({ length: 81 }, (_, i) => i * 0.01);
  const curve = fn => recoveries.map(r => {
    const { hazard } = bondImpliedHazard({ ...BOND, recovery: r });
    return [r, fn(hazard, r)];
  });
  const lines = [
    { label: 'Implied hazard λ', className: 'teal', values: curve(h => h * 100) },
    { label: 'Vanilla CDS spread', className: 'rust', values: curve((h, r) => cdsValuation({ hazard: h, recovery: r, maturity: 5, rate: 0.05, frequency: 4 }).spread * 100) },
    { label: 'Binary CDS spread', className: 'rust dashed', values: curve((h, r) => binaryCdsValuation({ hazard: h, recovery: r, maturity: 5, rate: 0.05, frequency: 4 }).spread * 100) },
  ];
  return <section id="recovery" className="lab"><Heading number="02" title="Change the recovery. Watch the spread stay put.">The recovery rate is the one input you cannot observe in the market. Fix the bond price, change only the assumed recovery, and see what the market must then believe about defaults.</Heading>
    <div className="experiment"><aside className="controls"><p className="eyebrow">ONE BOND PRICE · MANY RECOVERIES</p><Slider id="assumed-recovery" label="Assumed recovery R" value={recovery} min={0} max={0.8} step={0.01} display={pct} onChange={setRecovery} /><button onClick={() => setRecovery(RECOVERY_DEFAULT)}>Reset recovery</button>
      <dl className="fixed-inputs"><div><dt>5-year Treasury zero yield</dt><dd>5.00%</dd></div><div><dt>5-year corporate zero yield</dt><dd>5.50%</dd></div><div><dt>Treasury price / corporate price</dt><dd>$77.88 / $75.96</dd></div><div><dt>PV of the cost of defaults</dt><dd>$1.92 per $100</dd></div><div><dt>Yields</dt><dd>Continuous compounding</dd></div></dl>
      <p className="small">The bond price gap is fixed at the paper's example (p. 5). Only the recovery assumption moves. The hazard rate is backed out of that gap; the spreads are then priced from the implied hazard.</p>
    </aside><div className="panel"><div className="stats" aria-live="polite"><Stat label="IMPLIED 5-YEAR DEFAULT PROB." id="implied-default-prob">{pct(implied.defaultProbability)}</Stat><Stat label="IMPLIED HAZARD λ" id="implied-hazard">{pct(implied.hazard)}</Stat><Stat label="VANILLA PAR SPREAD" id="recovery-spread">{bp(vanilla.spread)}</Stat></div>
      <Chart id="recovery-chart" title="Implied hazard, vanilla spread and binary spread versus assumed recovery" description={`At an assumed recovery of ${pct(recovery)}, the fixed $1.92 bond price gap implies a 5-year default probability of ${pct(implied.defaultProbability)} and a hazard rate of ${pct(implied.hazard)} per year. The vanilla spread is ${bp(vanilla.spread)}; the binary spread is ${bp(binary.spread)}.`} lines={lines} xMax={0.8} yMax={3} xLabel="Assumed recovery rate R" yLabel="% per year" marker={{ x: recovery, y: implied.hazard * 100 }} />
      <p className="interpretation">A higher recovery means each default costs less, so the same $1.92 price gap needs <em>more</em> defaults to explain it: the implied hazard rises from {pct(bondImpliedHazard({ ...BOND, recovery: 0 }).hazard)} at R = 0% to {pct(bondImpliedHazard({ ...BOND, recovery: 0.5 }).hazard)} at R = 50%. The vanilla payoff falls by the same logic, so the spread moves only from {bp(cdsValuation({ hazard: bondImpliedHazard({ ...BOND, recovery: 0 }).hazard, recovery: 0, maturity: 5, rate: 0.05, frequency: 4 }).spread)} to {bp(cdsValuation({ hazard: bondImpliedHazard({ ...BOND, recovery: 0.5 }).hazard, recovery: 0.5, maturity: 5, rate: 0.05, frequency: 4 }).spread)}. The binary contract pays a fixed $1, so it has no offsetting payoff effect — its spread roughly doubles over the same range. <a href={source(19)}>Figure 1, p. 19 ↗</a> <a href={source(20)}>Figure 2, p. 20 ↗</a></p>
    </div></div>
    {advanced && <div className="advanced"><h3>Why the offset works — and its limits</h3><div className="equations"><p>G − B = present value of the cost of defaults &nbsp; · &nbsp; p = (G − B) / [(1 − R̂) · 100 · v(T)]</p><p>λ = −ln(1 − p) / T &nbsp; · &nbsp; s ≈ λ(1 − R̂)</p></div><p>The bond price pins the product (1 − R̂) × (default probability). Raising R̂ shrinks the first factor, so the second must grow — that is the whole mechanism. The spread is λ(1 − R̂), the same product, so it barely moves. The paper's Figure 1 shows this for its Cases A, B and C; the insensitivity holds while the recovery rate is in the 0% to 50% range. Push the slider to 80% and the spread starts to drift up, because the exact inversion λ = −ln(1 − p)/T is convex in p.</p><p>Two qualifications from the paper. First, the extraction assumes the <em>only</em> reason the corporate bond sells below the Treasury is default risk — liquidity, taxes and other spreads are ignored. Second, equations (7)–(8) bound the yields a bond can have for a given recovery assumption: a yield outside the bounds means either the recovery assumption is wrong or the bond is mispriced. <a href={source(11)}>Bounds, pp. 11–12 ↗</a></p></div>}
  </section>;
}

function defaultDateLabel(years) {
  const date = new Date(2000, 2 + Math.round(years * 12), 1);
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
function paymentDateLabel(year) {
  return new Date(2000 + year, 2, 1).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function DealLab({ advanced }) {
  const [deal, setDeal] = useState({ ...DEAL_DEFAULTS });
  const result = workedExample(deal);
  const update = key => next => setDeal(d => ({ ...d, [key]: next }));
  const isPaperExample = deal.notional === 100_000_000 && deal.spread === 0.009 && deal.defaultTime === 3.5 && deal.postDefaultPrice === 35;
  return <section id="deal" className="lab"><Heading number="03" title="One deal, in dollars.">The paper opens with a single swap. Rebuild it, then break it: change the notional, the premium, when default strikes, and what the bond is worth afterwards.</Heading>
    <div className="experiment"><aside className="controls"><p className="eyebrow">FIVE-YEAR SWAP · ANNUAL PREMIUMS · FROM MAR 1, 2000</p>
      <Slider id="notional" label="Notional principal" value={deal.notional} min={10_000_000} max={500_000_000} step={10_000_000} display={money} onChange={update('notional')} />
      <Slider id="deal-spread" label="Annual premium (spread)" value={deal.spread} min={0.001} max={0.05} step={0.0005} display={x => `${(x * 10000).toFixed(0)} bp`} onChange={update('spread')} />
      <Slider id="default-time" label="Default occurs after" value={deal.defaultTime} min={0} max={5} step={0.25} display={x => `${x.toFixed(2)} years`} onChange={update('defaultTime')} />
      <Slider id="post-default-price" label="Bond value after default" value={deal.postDefaultPrice} min={0} max={100} step={1} display={x => `$${x.toFixed(0)} per $100 par`} onChange={update('postDefaultPrice')} />
      <button onClick={() => setDeal({ ...DEAL_DEFAULTS })}>Reset deal</button><p className="small">Annual premiums are paid each March 1 while no default has occurred. On default the buyer pays the premium accrued since the last payment date and no further premiums. Cash settlement pays par minus the post-default bond value.</p>
    </aside><div className="panel"><div className="stats" aria-live="polite"><Stat label="PREMIUMS PAID BEFORE DEFAULT" id="premiums-paid">{money(result.premiumsPaid)}</Stat><Stat label="ACCRUAL OWED AT DEFAULT" id="accrual-owed">{money(result.accrual)}</Stat><Stat label="CASH PAYOFF" id="cash-payoff">{money(result.payoff)}</Stat></div>
      <div className="ensemble"><div><p className="eyebrow">CASH FLOWS · BUYER'S SIDE</p><h3>What changes hands, and when.</h3><p>Premiums flow from buyer to seller until default. At default the buyer pays the accrued premium, then receives the payoff. With physical settlement the buyer would instead deliver {money(deal.notional)} of bonds and receive {money(deal.notional)} in cash.</p></div><table><caption className="sr-only">Cash flows of the credit default swap in the worked example</caption><thead><tr><th scope="col">Date</th><th scope="col">Flow</th><th scope="col">Amount</th></tr></thead><tbody>
        {Array.from({ length: result.fullPayments }, (_, i) => <tr key={i}><th scope="row">{paymentDateLabel(i + 1)}</th><td>Annual premium</td><td>{money(result.annualPremium)}</td></tr>)}
        <tr><th scope="row">{defaultDateLabel(deal.defaultTime)}</th><td>Accrued premium at default</td><td>{money(result.accrual)}</td></tr>
        <tr className="selected"><th scope="row">{defaultDateLabel(deal.defaultTime)}</th><td>Cash payoff (par − bond value)</td><td>{money(result.payoff)}</td></tr>
      </tbody></table></div>
      <p className="interpretation">{isPaperExample ? `This is the paper's deal exactly: ${money(result.fullPayments * result.annualPremium)} of premiums over three full years, ${money(result.accrual)} of accrual for the half-year to September 1, 2003, and a ${money(result.payoff)} payoff when the bond is worth $35 per $100 of par. ` : `At these settings the buyer has paid ${money(result.totalPaidByBuyer)} in total by the default date and receives ${money(result.payoff)} back. `}The payoff is (100 − Q)% of notional, where Q is the polled mid-market price of the reference obligation after default. <a href={source(3)}>Worked example, pp. 3–4 ↗</a></p>
    </div></div>
    {advanced && <div className="advanced"><h3>What the example leaves out</h3><p>The $900,000 annual premium is the paper's <em>given</em> spread of 90 bp, not a spread computed from bond prices — the valuation machinery of the first two labs is what would justify it. Physical settlement and cash settlement give the same economics when the buyer holds the reference obligation; the difference matters when the buyer does not, or when the cheapest-to-deliver bond is worth less than the reference obligation. The accrued premium at default is why the premium leg in the valuation includes an accrual term e(t): a default halfway through a payment period still costs the buyer half a period's premium.</p><p>Binary, basket, contingent and dynamic CDS are variations the paper names but does not price here; the binary case is the exception, and its spread is shown in the recovery lab. Counterparty default risk is excluded throughout — the companion paper, <em>Valuing Credit Default Swaps II</em>, takes it up. <a href={source(4)}>Variations, p. 4 ↗</a></p></div>}
  </section>;
}

function App() {
  const [advanced, setAdvanced] = useState(readDepth);
  const [answer, setAnswer] = useState("");
  function depth(value) { setAdvanced(value); try { localStorage.setItem(storageKey, value ? 'advanced' : 'foundation'); } catch { /* Computation works without storage. */ } }
  return <><a className="skip-link" href="#balance">Skip to the experiments</a><ObservatoryNav slug="hull-white-2000-cds" /><main className="hw-main"><header className="hero"><div className="hero-top"><p className="eyebrow">THE CDS OBSERVATORY / 2000</p><span>THREE EXPERIMENTS · ONE BIG IDEA</span></div><h1>Two legs.<br /><em>One spread.</em></h1><div className="hero-bottom"><div><p className="lede">What should insurance against a company's default cost? Price the premiums, price the payoff, and let the two legs settle the spread — then watch that spread refuse to move when you change the recovery rate.</p><p className="source-line"><em>Valuing Credit Default Swaps I: No Counterparty Default Risk</em><br />John Hull &amp; Alan White · The Journal of Derivatives 8(1), 29–40<br /><a href="https://archive.nyu.edu/handle/2451/26688" target="_blank" rel="noreferrer">Archive record ↗</a> <span aria-hidden="true"> / </span> <a href={source(1)} target="_blank" rel="noreferrer">Read the source PDF ↗</a></p></div><div className="hero-seal" aria-hidden="true"><span>THE SPREAD IS</span><b>λ(1−R)</b><span>HAZARD × LOSS</span></div></div><div className="chapter-row"><nav aria-label="Exhibit chapters"><a href="#balance">01 / Two legs</a><a href="#recovery">02 / Recovery</a><a href="#deal">03 / The deal</a><a href="#evidence">Evidence</a></nav><div className="depth" role="group" aria-label="Learning depth"><button aria-pressed={!advanced} onClick={() => depth(false)}>Foundation</button><button aria-pressed={advanced} onClick={() => depth(true)}>Advanced</button></div></div></header>
    <aside className="assumptions"><b>The model's world</b><span>Constant hazard rate · flat risk-free rate · quarterly premiums with accrual on default · recovery independent of default timing · no counterparty default risk. Par spreads are model values under these assumptions, not market quotes.</span></aside>
    <BalanceLab advanced={advanced} /><RecoveryLab advanced={advanced} /><DealLab advanced={advanced} />
    <section id="evidence" className="evidence"><div><p className="eyebrow">BACK TO THE PAPER</p><h2>A price from bond prices,<br /><em>with one unobservable input.</em></h2><p>The two-leg valuation, the bond-price bootstrap, the recovery insensitivity and the worked example are paper results. These sliders, curves and cash-flow tables are original educational reconstructions, not the authors' data. The recovery lab uses the paper's zero-coupon bond example; the full bootstrap behind Table 3 is recomputed in the Advanced section of the first lab.</p><p>Page references use the working paper FIN-00-021, internally paginated 1–35, which is also the physical PDF page. The journal version is condensed to pp. 29–40 and does not map by a fixed offset. The original PDF remains private in this workspace; the links open the NYU archive copy.</p><p>The paper's real-data application prices Ashland Inc. swaps from July 13, 2000 bond quotes and finds the equation (12) adjustment a clear improvement over the naive yield spread. Those spreads are quoted in the paper, not recomputed here.</p></div><div className="evidence-links"><a href={source(3)}>CDS mechanics &amp; worked example · pp. 3–4 ↗</a><a href={source(5)}>Default probability from bond prices · p. 5 ↗</a><a href={source(6)}>Bootstrap, equations (2)–(4) · pp. 6–8 ↗</a><a href={source(10)}>Claim amounts &amp; Tables 2–3 · pp. 9–11 ↗</a><a href={source(13)}>Valuation, equation (9) · pp. 13–14 ↗</a><a href={source(16)}>No-arbitrage shortcut, equation (12) · pp. 15–17 ↗</a><a href={source(19)}>Recovery sensitivity, Figure 1 · p. 19 ↗</a><a href={source(20)}>Binary CDS, Figure 2 · p. 20 ↗</a><a href={source(22)}>Ashland application · pp. 22–23 ↗</a></div></section>
    {advanced && <section className="advanced"><h3>Beyond the first paper</h3><p>This paper assumes no counterparty default risk and a single reference entity. Its companion, Hull and White (2000), <em>Valuing Credit Default Swaps II: Modeling Default Correlations</em>, extends the analysis to payoffs contingent on multiple reference entities and to counterparty default risk. The independence of interest rates, default probabilities and recovery rates is also an approximation: the paper discusses the two offsetting effects of a rate–default correlation on pages 20–21 and cites Moody's evidence that the correlations are small.</p><p>Later reduced-form work builds directly on this machinery: Duffie and Singleton (1999) on the term structure of swap yields, and Li (2000) on default correlation and CDO pricing, both in the same Bucket 5 arc of the library.</p></section>}
    <section className="knowledge"><div><p className="eyebrow">CHECK THE IDEA</p><h2>A bond's price is fixed. You raise the assumed recovery rate. What happens to the implied default probability?</h2></div><div><div className="answers">{['It rises', 'It falls', 'Nothing changes'].map(item => <button key={item} aria-pressed={answer === item} onClick={() => setAnswer(item)}>{item}</button>)}</div>{answer && <p className="answer-feedback" role="status">{answer === 'It rises' ? 'Correct. The price gap is fixed, so a smaller loss per default needs more defaults to explain it. That is why the vanilla spread barely moves: the payoff falls by the same logic.' : 'Try again. A higher recovery means each default costs less, so the fixed price gap needs more defaults to explain it — the implied probability rises.'}</p>}<button className="text-button" onClick={() => setAnswer('')}>Reset answer</button></div></section>
    <section className="glossary"><p className="eyebrow">POCKET GLOSSARY</p><dl><div><dt>Hazard rate λ</dt><dd>Instantaneous default intensity: λ dt is the probability of default in the next short interval, given survival so far.</dd></div><div><dt>Risk-neutral default probability</dt><dd>Default probability implied by market prices under no-arbitrage pricing — not a forecast of actual defaults.</dd></div><div><dt>Recovery rate R</dt><dd>Fraction of the claim bondholders receive after default; 1 − R is the loss given default.</dd></div><div><dt>Par spread</dt><dd>The annual premium, as a percent of notional, that makes the premium and protection legs equal in present value.</dd></div><div><dt>Risky annuity</dt><dd>Present value of $1 per year of premiums, paid only while the reference entity survives, including accrual on default.</dd></div><div><dt>Credit event</dt><dd>The contractually defined default — failure to pay, bankruptcy, restructuring — that triggers the payoff.</dd></div><div><dt>Accrual payment</dt><dd>The part-period premium the buyer owes when default falls between payment dates.</dd></div><div><dt>Binary CDS</dt><dd>A CDS paying a fixed dollar amount on default, rather than par minus the bond's post-default value.</dd></div></dl></section>
  </main><PaperContinuation slug="hull-white-2000-cds" /></>;
}

class ErrorBoundary extends React.Component {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  componentDidCatch(error) { console.error("Hull–White CDS exhibit:", error.message); }
  render() { return this.state.error ? <main className="hw-main"><h1>The experiment could not load.</h1><p>Reload to restore valid defaults. The source reading guide below remains available.</p><button onClick={() => window.location.reload()}>Reload exhibit</button><p><a href="/">Back to the paper library</a></p></main> : this.props.children; }
}
createRoot(document.getElementById("root")).render(<ErrorBoundary><App /></ErrorBoundary>);
