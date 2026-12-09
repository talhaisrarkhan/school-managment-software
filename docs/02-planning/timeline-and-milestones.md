# Timeline and Milestones

| | |
|---|---|
| Phase | 2: Planning |
| Version | 1.0 |
| Date | 2026-12-09 |

```mermaid
gantt
  dateFormat YYYY-MM-DD
  title Taleem360 release plan
  section Done
  Survey and blueprint          :done, 2026-12-01, 2026-12-04
  First release (Express/Vite)  :done, 2026-12-02, 2026-12-04
  NestJS + Next.js rewrite      :done, 2026-12-04, 2026-12-06
  v2.2 flows, security, docs    :done, 2026-12-07, 2026-12-09
  section Pilot
  Onboard 3 pilot schools       :2026-12-14, 10d
  UAT and fixes                 :2027-01-04, 20d
  Go/no-go                      :milestone, 2027-01-29, 0d
  section Next release
  SMS gateway                   :2027-02-01, 7d
  Payment gateways + Raast QR   :2027-02-08, 25d
  Two-factor sign-in            :2027-03-08, 5d
  Online admission form         :2027-03-15, 5d
```

| ID | Milestone | Exit criteria | Target |
|---|---|---|---|
| M3 | v2.2 ready for pilot | All tests green in CI, docs phase 0–7 complete | 2026-12-09 |
| M4 | Pilot schools onboarded | Classes, students, staff, fee structures entered; staff trained | 2026-12-24 |
| M5 | UAT signed | [UAT sign-off](../05-testing/uat-signoff.md) by each pilot school; no open P1/P2 | 2027-01-29 |
| M6 | General availability | [Go-live checklist](../06-deployment/go-live-checklist.md) complete, paid hosting tier | 2027-02-01 |
| M7 | Payments release | Gateway contracts signed, reconciliation tested | 2027-03 |
