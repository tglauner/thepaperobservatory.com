# The CDS Observatory

Three interactive reconstructions of Hull and White (2000), *Valuing Credit Default Swaps I: No Counterparty Default Risk*: the two-leg balance that sets the par spread; the recovery-rate sensitivity that backs default probabilities out of a fixed bond price; and the paper's $100 million worked example in dollars. Foundation and Advanced views include source links, assumptions, a glossary and a knowledge check.

From the repository root:

```bash
npm ci
npm start
```

Open http://127.0.0.1:5173/hull-white-2000-cds/. For an isolated exhibit:

```bash
npm run dev --workspace papers/hull-white-2000-cds
```

Open http://127.0.0.1:5179/hull-white-2000-cds/. For the complete built collection, with all cross-links available:

```bash
npm run check
npm run cloud:verify
npm run preview
```

Open http://127.0.0.1:4173/hull-white-2000-cds/. Built preview avoids conflicts with existing exhibit development servers. Stop a server with Control-C in its terminal; preserve servers owned by other tasks.

Validation: `npm run test --workspace papers/hull-white-2000-cds` tests the par-spread identity, the flat-curve limit, the paper's zero-coupon example, the bond-implied hazard and recovery insensitivity, the binary-CDS contrast, the Table 3 reconstruction, the Case A spread, the equation (12) shortcut, the worked example and the limiting cases. Root `npm test` and `npm run build` include all exhibits. Preview serves the assembled `dist/` with no development proxies. This work is prepared for local owner review; no commit, cloud CI or publication is implied.

The unchanged source PDF is ignored/private at `FIN-00-021.pdf`. SHA-256: `901536438eee69aaa9fe20153447b71274429fd8b612d53bf17ea3e5b16610ed`. Thirty-five physical pages, internally paginated 1–35; the journal version is pp. 29–40 and does not map by a fixed offset. No public PDF redistribution rights have been established. Read the [NYU archive record](https://archive.nyu.edu/handle/2451/26688) or the [direct archive PDF](https://archive.nyu.edu/bitstream/2451/26688/2/FIN-00-021.pdf), and see [the evidence map](docs/paper-analysis.md).

The labs use a constant hazard rate, a flat risk-free rate and quarterly premiums with accrual on default, and set accrued interest on the reference obligation to zero — the paper's Case A reconstruction in the Advanced section keeps it. The recovery lab uses the paper's zero-coupon bond example; the full bond bootstrap is recomputed for Case A. Spreads are model values under these assumptions, not market quotes. Storage key `hull-white-2000-cds-observatory:depth` is independent of other papers; the quiz stays in component memory. No new services or dependencies are introduced.

To undo this addition, remove the Hull–White workspace, catalog entry, collection card, course mapping and workspace test registration; regenerate the lockfile and collection build. Preserve all unrelated pre-existing edits and other workspaces.

Local acceptance on 2026-12-07: all **12** new numerical checks passed, including the par-spread identity, the Table 3 reconstruction (both claim columns), the Case A spread of 1.9450% against the paper's 1.944%, and the exact $100m / 90 bp worked example. The workspace build passed. Browser checks (sliders, recovery inversion, reset, Foundation/Advanced, quiz, keyboard focus, narrow layout, source routes, library regressions) are outstanding — no headless browser was available in this run — and the exhibit renders its error fallback until the catalog entry is registered, because the shared continuation calls `getPaper` for the slug. See [generation metadata](docs/generation.json).
