# Placement Portal Application (PPA)

A campus placement portal for **Admin (Institute)**, **Companies**, and **Students**.
Built with Flask (API), Vue 3 + Bootstrap (UI), SQLite (DB), and Redis + Celery (caching & batch jobs).

## Tech stack
| Layer        | Tech                                  |
|--------------|---------------------------------------|
| API          | Flask + Flask-JWT-Extended            |
| UI           | Vue 3 (CDN) + Bootstrap 5             |
| Database     | SQLite (created programmatically)     |
| Caching      | Redis (via Flask-Caching)            |
| Batch jobs   | Celery + Redis (worker + beat)       |

## Folder structure
```
placement-portal/
├── backend/
│   ├── app.py            # app factory, serves frontend, seeds admin
│   ├── config.py
│   ├── extensions.py
│   ├── utils.py          # role decorator + cache helpers
│   ├── celery_app.py     # celery instance + schedule
│   ├── tasks.py          # reminders, monthly report, CSV export
│   ├── models/           # unified User + profiles + Drive + Application
│   └── routes/           # auth, admin, company, student blueprints
└── frontend/
    ├── index.html        # entry point (CDN)
    ├── app.js            # store + API helper + routing
    └── components/       # Login, Register, and 3 dashboards (.js)
```

## Setup

### 1. Backend
```bash
cd backend
python -m venv venv
# Windows: venv\Scripts\activate
source venv/bin/activate
pip install -r requirements.txt
python app.py
```
This creates the SQLite DB, seeds the admin, and serves everything at
**http://localhost:5000**.

**Admin login:** `admin` / `admin123`

### 2. Redis (for caching + Celery)
Install and start Redis (WSL/Linux/Mac: `redis-server`; Windows: use WSL or Memurai).
The app still runs without Redis — caching simply no-ops and background jobs are skipped.

### 3. Background jobs (open two more terminals, with the venv active)
```bash
cd backend
celery -A tasks worker --loglevel=info        # runs the CSV export + tasks
celery -A tasks beat --loglevel=info          # runs the daily / monthly schedules
```

## Roles & flow
1. **Company** registers → status `pending`.
2. **Admin** approves the company, then approves the drives it creates.
3. **Student** registers, sees approved drives, applies (eligibility + no duplicates enforced).
4. **Company** shortlists / selects / rejects applicants.
5. **Student** exports their application history as CSV (async Celery job).

## Batch jobs
- **Daily reminders** — deadline reminders (Google Chat webhook / logged).
- **Monthly report** — HTML placement report for admin, saved to `backend/reports/`.
- **CSV export** — student-triggered async export, saved to `backend/exports/`.

## Notes
- Admin exists only via seeding — there is no admin registration.
- Configure secrets / Redis URLs / webhook via environment variables (see `config.py`).
