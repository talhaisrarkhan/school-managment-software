# Service Level Agreement (SLA): draft

| | |
|---|---|
| Phase | 7: Maintenance |
| Version | 2.2 |
| Date | 2026-12-09 |

Draft terms for paying schools. Final figures are a business decision; they assume paid hosting tiers ([go-live checklist](../06-deployment/go-live-checklist.md)).

## 1. Availability
- **Target:** 99.5% a month, measured on `/api/health/ready` and the website every minute.
- **Excluded:** planned maintenance announced 48 h ahead (outside 07:00–17:00 Pakistan time, Monday–Saturday), outages of the school's own internet, and third-party gateway outages.

## 2. Support hours
Monday–Saturday, 09:00–18:00 Pakistan time (PKT). P1 incidents are handled at any time.

## 3. Severity and response

| Severity | Definition | First response | Target fix or workaround |
|---|---|---|---|
| P1 | Data leak between schools; money wrong or lost; nobody can sign in | 1 h (24/7) | 4 h |
| P2 | A main flow (fees, attendance, results) blocked for a school, no workaround | 4 business hours | 1 business day |
| P3 | Wrong behaviour with a workaround | 1 business day | Next release |
| P4 | Cosmetic or question | 2 business days | When planned |

## 4. Data
- Recovery point: at most 24 hours (target: minutes with Neon point-in-time restore).
- Recovery time: at most 4 hours.
- The school owns its data and can ask for a full export of its school at any time.
- Data of a school that leaves is deleted 30 days after the end of the contract, unless the law requires otherwise.

## 5. Security incidents
Schools affected by a confirmed personal-data breach are told within 24 hours of confirmation, with what happened, what data, and what to do.

## 6. Service credits (proposal)
| Monthly availability | Credit |
|---|---|
| < 99.5% | 10% of the month's fee |
| < 99.0% | 25% |
| < 95.0% | 50% |
