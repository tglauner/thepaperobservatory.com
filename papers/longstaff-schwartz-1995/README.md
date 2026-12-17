# The Risky Debt Observatory

Interactive companion to Longstaff & Schwartz (1995), "A Simple Approach to
Valuing Risky Fixed and Floating Rate Debt", *The Journal of Finance* 50(3),
789–819. DOI: 10.1111/j.1540-6261.1995.tb04037.x.

Three experiments: the credit-spread term structure (leverage, volatility,
writedown/priority), fixed-rate zero vs floating-rate note (price, spread or
discount margin, duration), and correlation ρ with rate level (spreads narrow
as rates rise, widen as ρ rises; risky duration below risk-free). Foundation
and Advanced paths.

Source PDF: free JSTOR scan obtained Dec 14, 2026 (32 physical pages incl.
cover; printed 789–819), SHA-256
1303b72d33d71c5971ea93f9bdc6f2b8d82db1d84f7f5129983ff6078543cd81, kept local
only (PDFs are gitignored and excluded from public builds). The labs are a
labelled first-passage reconstruction, not the paper's closed form.

Approved by Tim Dec 14, 2026. Run: `npm run dev --workspace
papers/longstaff-schwartz-1995` (port 5181). Tests: `npm run test
--workspace papers/longstaff-schwartz-1995`.
