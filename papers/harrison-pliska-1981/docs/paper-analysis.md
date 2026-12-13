# Paper analysis — Harrison & Pliska (1981)

## Citation (verified)
J. Michael Harrison & Stanley R. Pliska, "Martingales and stochastic integrals
in the theory of continuous trading", *Stochastic Processes and their
Applications* 11(3), 1981, pp. 215–260. DOI 10.1016/0304-4149(81)90026-0.
Verified Dec 12, 2026 against the ScienceDirect/DOI record and RePEc listing.

## Source acquisition — unavailable, recorded honestly
No free copy of the journal article exists (ScienceDirect paywall) and
Northwestern Discussion Paper 454 has no download (RePEc lists no file;
re-checked Dec 5–6, 2026, see the goal workspace diagnosis). Therefore:
- No source PDF is preserved in this folder.
- `sourceHash` in `shared/catalog.js` is `null` with
  `sourceHashStatus: "unavailable"` — never a placeholder hash.
- `sourcePages: 46` is the printed page count (215–260), not a physical PDF
  page count.
Tim authorized proceeding on this basis Dec 12, 2026 ("You do H&P all
yourself"), resolving the Nov 28–Dec 12 block. If Tim later supplies the
journal PDF, compute the real SHA-256, set `sourceHash`, drop the status
field, and add a claim-to-page evidence map.

## Core claim
Frictionless continuous-trading market: prices are semimartingales, gains are
stochastic integrals, admissibility excludes doubling strategies. The market
is complete (every contingent claim replicable) iff the price process has a
martingale representation property — in modern terms, iff the equivalent
martingale measure is unique (second fundamental theorem of asset pricing).
Black–Scholes is the complete special case.

## Exhibit reconstruction (labelled as such on the page)
Three-state one-period market, 5% rate. Bond + stock (130/105/80, price 100):
martingale measures form the segment between (1/2,0,1/2) and (0,1,0);
strike-105 call price interval [0, 25·0.5/1.05]. Adding a middle-state claim
(pays 10 in Middle, price 10·0.30/1.05) pins q = (0.35, 0.30, 0.35): unique
measure, complete market, exact replication. A mispriced third asset
(price 12, implying q_mid = 1.26) leaves no martingale measure — arbitrage,
the first theorem. All numbers recomputed by `src/lib/market.js` and asserted
in `tests/math.test.js` (12 tests).

## Limits
Toy finite model, not the paper's continuous-time example; no claim-to-page
evidence map is possible without the PDF; abstract-level grounding only.
