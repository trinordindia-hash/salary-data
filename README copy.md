# Multi-Company Payroll & Attendance Management SaaS

This project contains separate Admin and Company User applications with a Node.js + MongoDB API.

## Structure

- `backend/` — Express API, MongoDB models, services, validation, and seed jobs
- `frontend/` — Company user app
- `admin/` — Admin app

## Quick start

1. Copy `backend/.env.example` to `backend/.env` and set MongoDB, JWT, and mail configuration. The JWT secret must be at least 32 characters. The project uses the `payroll_system` database name in the configured MongoDB cluster; this is a logical remote database, not a local folder.
2. Copy `frontend/.env.example` to `frontend/.env` and `admin/.env.example` to `admin/.env` if the API is not at `http://localhost:5000/api`.
3. Configure `DEFAULT_ADMIN_EMAIL` and a unique password of at least 12 characters. Never use example credentials in production.
4. Set `ADMIN_REGISTRATION_MODE=development` in `backend/.env` to enable local admin registration.
5. Install dependencies in each app:
   - `cd backend && npm install`
   - `cd frontend && npm install`
   - `cd admin && npm install`
6. Start backend and seed the first admin:
   - `cd backend && npm run dev`
   - In another terminal: `cd backend && npm run seed:admin`
7. Start frontend and admin separately:
   - `cd frontend && npm run dev`
   - `cd admin && npm run dev`

The Admin login page's **Register admin** form saves an active administrator to MongoDB in development mode. Registration is limited to loopback requests and is disabled whenever `NODE_ENV=production`; new accounts must then sign in normally. Do not enable this mode on a publicly reachable production service.

The current MongoDB URI has been set to the previously unused `payroll_system` database. Existing data in the old remote/default database is left untouched; restart the backend to connect to the new empty database.

To reset an existing admin password, set `DEFAULT_ADMIN_EMAIL` to that administrator's exact login email and `DEFAULT_ADMIN_PASSWORD` to a new password of at least 12 characters, then run `cd backend && npm run seed:admin -- --reset-password`. This explicit option only resets an existing admin; normal seeding does not change existing passwords.

## Implemented functionality

- Real database-backed admin and company authentication, company administration, employee CRUD, company profile and payroll setting reads.
- Email-based password reset for company and admin users; admin tools can trigger a company login reset email.
- Company-scoped attendance import preview and explicit confirmation for repeated employee-block `.xls` and `.xlsx` workbooks; import history is stored and duplicate date records are rejected.
- Payroll preview/finalization with salary and attendance snapshots, formula evaluation, duplicate-period protection, and downloadable salary-slip PDFs.
- Company-scoped attendance, payroll and employee Excel exports.
- React Query-backed company and admin dashboards and tables.

## Validation and limitations

- Run backend unit tests with `cd backend && npm test`. Frontend builds: `cd frontend && npm run build` and `cd admin && npm run build`.
- To run the SAI ASIAN workbook regression test, set `SAI_ASIAN_WORKBOOK` to the supplied `.xls` file path before running backend tests. The customer workbook is not copied into the repository.
- The SAI ASIAN parser is based on the supplied prompt's format description. The actual `Monthly_DetailedReport sai asian oct 2026.xls` workbook was not present in the workspace, so its employee counts and totals have not been verified against the customer fixture.
- The flexible column-mapping/template import system, general PDF reports, payroll drafts, employee master import, and full report filtering still require implementation.
- Review `FUNCTIONALITY-GAP-REPORT.md` for baseline status; this implementation is not yet a complete production-ready SaaS.

## Production notes

- Configure JWT secrets, MongoDB URLs, and email settings in `.env` files.
- Sign in to the admin app with the seeded admin credentials.
