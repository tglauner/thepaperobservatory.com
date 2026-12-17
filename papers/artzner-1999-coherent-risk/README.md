# The Coherence Observatory

Interactive companion to Artzner, Delbaen, Eber & Heath (1999), "Coherent
Measures of Risk", *Mathematical Finance* 9(3), 203–228.
DOI: 10.1111/1467-9965.00068.

Three experiments on two identical $100-loss bonds (sliders: default
probability, default correlation, confidence level): the VaR subadditivity
counterexample (95% VaR $0 each alone, $100 combined at p = 4%,
independent), Expected Shortfall vs VaR with diversification benefit
(ES $80 alone, $103.20 combined vs $160 sum), and a live four-axiom
coherence checklist for VaR / ES / expected loss / worst case. Foundation
and Advanced paths; Advanced covers acceptance sets, the dual
representation ρ(X) = sup_Q E_Q[−X], TCE vs WCE/ES on atoms, and spectral
measures (labelled as post-1999).

Source: genuine author preprint dated 22 July 1998 from Delbaen's ETH page
(`artzner-1999-coherent-risk.pdf`, 24 physical pages, local only, excluded
from public builds), SHA-256
`c401ba97ce2fe7e779ccf279942b310f9ecf32d30842f44f447de579b91b03a3`.
It is the preprint, not the journal version — see `docs/paper-analysis.md`.

Run: `npm run dev --workspace papers/artzner-1999-coherent-risk` (port 5188).
Tests: `npm run test --workspace papers/artzner-1999-coherent-risk`.
