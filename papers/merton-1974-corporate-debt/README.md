# The Structural Credit Observatory

Interactive companion to Merton (1974), "On the Pricing of Corporate Debt: The
Risk Structure of Interest Rates", *The Journal of Finance* 29(2), 449–470.
DOI: 10.1111/j.1540-6261.1974.tb03058.x (JSTOR stable 2978814).

Three experiments on one firm (V = $100) with a single zero-coupon debt issue:
the equity/debt split of firm value (equity as a call, debt as risk-free debt
minus a default put), the credit-spread term structure (rising for safe firms,
falling for distressed, humped in between), and distance to default with
physical versus risk-neutral default probabilities. Leverage, asset volatility,
maturity, rate and physical-drift sliders; Foundation and Advanced paths, the
Advanced text giving the d1/d2 equations in the quasi-debt ratio, the spread
formula, and the model's limits (default only at maturity — Black & Cox 1976).

Differentiated from the Black–Scholes companion: no option on a traded stock;
the objects are the capital-structure split, the spread curve, and default
probabilities under two measures.

Source PDF: unavailable (journal paywalled; no freely obtainable genuine copy
secured). No source hash is recorded — see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/merton-1974-corporate-debt` (port 5187).
Preview: port 4187. Tests: `npm run test --workspace papers/merton-1974-corporate-debt`.

Registration (shared files, not edited by this build): add the catalog entry in
`shared/catalog.js` (slug `merton-1974-corporate-debt`, devPort 5187,
previewPort 4187, labs 3, sourcePages 22, printedOffset 448, sourceFile null,
sourceHash null, sourceHashStatus "unavailable") and a `site-config.js`
category (credit/rates) before publishing; `PaperContinuation` throws for an
unregistered slug, so the page needs registration to render in production.
