# Legal texts

Product context: [../PRODUCT.md §10.4](../PRODUCT.md#10-weak-spots--risks). Texts: `src/screens/legal/index.tsx` (German only, binding), routes `/legal/imprint|privacy|terms|partners`. Status: drafted with the owner 2026-11-26, **not yet checked by a lawyer**.

## Decisions (owner, 2026-11-26)

- Operator: Felix Kinze & Leon Trepesch GbR (not registered as eGbR), USt-IdNr. DE463435130. Editor under § 18 Abs. 2 MStV: Felix Kinze.
- Server and web: Hetzner (Germany), same VPS for both.
- Minimum age 14; under 18 needs parental consent (§ 107 BGB). **Nothing relies on consent** (Art. 6 Abs. 1 lit. a), so Art. 8 DSGVO (parental consent under 16) never applies: features run on lit. b, device storage and push on § 25 Abs. 2 Nr. 2 TDDDG, crew signals on lit. f with an off switch. Keep it that way: a feature that needs consent (analytics, ads, marketing mail) needs an age check first.
- Pictures are copied to our own storage; clients never load third-party image hosts ([DATA_MODEL.md](DATA_MODEL.md#images)).
- Retention: plans + votes 90 days, rounds 1 day after the event, rate-limit counters 1 day, redemptions and audit log 3 years.

## What the texts cover, and why

| Rule | Where |
|---|---|
| § 5 DDG, § 27a UStG, § 18 Abs. 2 MStV | Impressum |
| DSA Art. 11/12 contact points | Impressum |
| DSA Art. 14 (moderation in T&Cs), 16 (notice: "Inhalt melden"), 17 (reasons) | Nutzungsbedingungen §9, Partnerbedingungen §6. Art. 20–28 don't apply (small enterprise, Art. 19). |
| § 5b Abs. 2 UWG ranking transparency, labelled ads | Nutzungsbedingungen §5 |
| P2B regulation (EU 2019/1150): ranking (Art. 5), reasons before restriction (Art. 4), 30 days notice to terminate, ≥15 days notice of changes (Art. 3), own content (Art. 7), data (Art. 9). Art. 11/12 don't apply (small enterprise). | Partnerbedingungen |
| Art. 13 DSGVO, Art. 21 objection set apart | Datenschutz |
| No Widerrufsbelehrung: free, and data is used only to provide the service (§ 312 Abs. 1a S. 2 BGB) | — |
| No ODR link: the EU platform was shut down in July 2025 | — |

## Open before launch

- [x] Address and phone in `OPERATOR` (2026-11-26).
- [ ] Mailbox hallo@mitda.de must exist and be read (it's the DSA contact point and the report address).
- [ ] Sign the processing agreements (Art. 28 DSGVO) and the standard contractual clauses the text claims: Hetzner (AVV in the console), Resend (DPA), Expo (DPA). If one of them is DPF-certified, the text may cite the DPF instead.
- [ ] Server log retention ≤ 7 days (reverse proxy and Convex), as the privacy text promises.
- [ ] OpenFreeMap: check its privacy terms, or self-host the tiles and drop the paragraph.
- [ ] Ask for consent to changed Nutzungsbedingungen in the app (the text promises it); not built yet.
- [ ] Transit ("Wie komm ich heim?"): add the home stop and the night reminder to the privacy text when they ship.
- [ ] Lawyer review of all four texts.
