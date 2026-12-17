# The CAPM Observatory

Interactive companion to Sharpe (1964), "Capital Asset Prices: A Theory of
Market Equilibrium under Conditions of Risk", *The Journal of Finance* 19(3),
425–442. DOI: 10.1111/j.1540-6261.1964.tb02865.x.

Three experiments: the security market line (beta, risk-free rate and market
premium sliders, alpha as vertical distance), the systematic vs idiosyncratic
variance decomposition with diversification as 1/N, and alpha/pricing errors
for six illustrative assets. Foundation and Advanced paths; Advanced derives
the SML from Markowitz tangency (beta = cov/var, price of covariance risk,
CML vs SML) and states the assumptions plus Roll's critique.

Source PDF: genuine JSTOR copy (stable 2977928) obtained from a University of
Washington course archive, preserved locally as `sharpe-1964.pdf` (19 physical
pages: cover sheet + printed 425–442), excluded from the public build.
SHA-256 in `docs/generation.json`; see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/sharpe-1964` (port 5183).
Preview: port 4183. Tests: `npm run test --workspace papers/sharpe-1964`.
