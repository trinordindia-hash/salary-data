# Functionality gap report

Status reflects repository inspection before the current implementation work.

| Feature | Status | Evidence |
|---|---|---|
| MongoDB startup | Partially functional | Mongoose connects, but development JWT fallback and incomplete model indexes remain. |
| Authentication | Partially functional | Backend login exists; frontend login stores a fake token. Password reset returns a token directly. |
| Company isolation | Partially functional | Some queries filter by company; other writes and model uniqueness are incomplete. |
| Employee management | Partially functional | Basic API CRUD exists; frontend is static and list/search/pagination are missing. |
| Attendance import | Not implemented | Existing parser assumes a five-column XLSX sheet, cannot read legacy XLS, and immediately writes without preview. |
| Attendance management | Partially functional | Basic records endpoint exists; attendance summaries, filters and correction audit trail are missing. |
| Payroll settings/calculation | Partially functional | A single simple formula can be evaluated; attendance inputs and historical snapshots are missing. |
| Company dashboard | Not implemented | Displayed metrics and company name are hardcoded. |
| Admin dashboard and company UI | Partially functional | Backend dashboard and company list endpoints exist; the UI still shows sample data. |
| Reports and exports | Not implemented | No report or export endpoints are present. |
| Automated tests | Not implemented | No test suite or actual attendance workbook is present in the repository. |

This report is a baseline, not a claim that the full acceptance workflow is complete.
