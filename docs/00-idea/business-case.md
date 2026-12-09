# Business Case: Taleem360

| | |
|---|---|
| Phase | 0: Idea and initiation |
| Version | 1.0 |
| Date | 2026-12-09 |
| Status | Ready for sign-off |

## 1. Problem

- **Schools:** fees, admissions and results are kept in registers or single-PC programs. Challans are written by hand, arrears are lost between months, and defaulter lists take days. Results are typed into spreadsheets, and parents queue at the office to ask about attendance and dues.
- **Families:** there is no reliable, city-wise list of schools with fees, levels and contact details. Choosing a school depends on word of mouth.

The [market survey](../01-Market-Survey.md) found that Pakistani buyers pick software mainly for its fee handling (challans, bank reconciliation, defaulters), then for parent access and result cards.

## 2. Options considered

| Option | Pros | Cons | Decision |
|---|---|---|---|
| A. Do nothing (registers / spreadsheets) | No cost | Errors, no parent access, no marketplace | Rejected |
| B. Resell an existing product | Fast | Little control, per-student fees, no marketplace, weak Pakistan-specific fee rules in many | Rejected |
| C. Desktop software per school | Works offline | Installs, backups and updates at every school; no parent portal | Rejected |
| D. **Multi-tenant SaaS with a public marketplace** | One deployment serves every school; the marketplace brings schools leads, which pays for the subscription | Needs strong tenant isolation and uptime | **Chosen** |

## 3. Benefits

| Benefit | For | How it is measured |
|---|---|---|
| Faster fee collection, fewer errors | School owner, accountant | Days to produce challans; reconciliation differences |
| Fewer office visits by parents | Front office, parents | Portal logins a month per family |
| Admission leads | School owner | Marketplace enquiries per school a month |
| Comparable school information | Families | Marketplace searches and contacts |
| Audit trail | Owner, auditors | Every change to fees and records is logged with user, IP, old and new values |

## 4. Revenue model (proposal)

- **Free listing** on the marketplace for every school.
- **Management subscription** per school, tiered by student count (for example up to 300, up to 1,000, above 1,000).
- **Optional paid add-ons:** SMS bundles, featured marketplace placement, data migration from old systems.

Prices are a business decision and are not fixed in this document.

## 5. Costs

- **Build:** see [WBS and estimates](../02-planning/wbs-and-estimates.md).
- **Run:** free/entry tiers of Vercel, Render and Neon at pilot size (see the charter). Costs grow with database size and API instances; the first paid step is about USD 20–50 a month.
- **Support:** first-line support by the platform team during the pilot ([SLA](../07-maintenance/sla.md)).

## 6. Risks

See the [risk register](../02-planning/risk-register.md). The two that could stop the business are a data leak between schools and wrong fee figures. Both are covered by automated tests on every commit (tenant probes, idempotent payments, reversal log, audit trail).

## 7. Recommendation

Proceed with option D. Run a pilot with three schools of different sizes (Primary only, Matric, and Intermediate college) before charging subscriptions.
