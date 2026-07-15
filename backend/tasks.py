import os
import csv
import json
from datetime import date, datetime, timedelta
from urllib import request as urlrequest

from celery_app import celery
from app import create_app
from extensions import db
from models import User, StudentProfile, Drive, Application

# A single Flask app instance to provide application context to tasks
flask_app = create_app()

EXPORT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "exports")
REPORT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "reports")
os.makedirs(EXPORT_DIR, exist_ok=True)
os.makedirs(REPORT_DIR, exist_ok=True)


def _notify(message):
    """Send a message to Google Chat if a webhook is set, else just log it.
    Stand-in for email/SMS/chat - keeps the demo runnable without extra setup."""
    print(f"[NOTIFY] {message}")
    url = flask_app.config.get("GCHAT_WEBHOOK_URL")
    if url:
        try:
            data = json.dumps({"text": message}).encode()
            req = urlrequest.Request(url, data=data,
                                     headers={"Content-Type": "application/json"})
            urlrequest.urlopen(req, timeout=5)
        except Exception as e:  # never let notification failure break the job
            print(f"[NOTIFY] webhook failed: {e}")


@celery.task(name="tasks.daily_reminders")
def daily_reminders():
    """Remind students about drives whose deadline is within the next 3 days."""
    with flask_app.app_context():
        soon = date.today() + timedelta(days=3)
        drives = Drive.query.filter(
            Drive.status == "approved",
            Drive.deadline != None,             # noqa: E711
            Drive.deadline >= date.today(),
            Drive.deadline <= soon,
        ).all()
        count = 0
        for drive in drives:
            applied_ids = {a.student_id for a in drive.applications}
            for student in StudentProfile.query.all():
                if student.user_id not in applied_ids and student.user.active:
                    _notify(f"Reminder for {student.name}: '{drive.job_title}' "
                            f"at {drive.company.company_name} closes on {drive.deadline}.")
                    count += 1
        return f"sent {count} reminders"


@celery.task(name="tasks.monthly_report")
def monthly_report():
    """Generate an HTML monthly placement activity report and 'email' the admin."""
    with flask_app.app_context():
        first_of_month = date.today().replace(day=1)
        drives_count = Drive.query.filter(Drive.created_at >= first_of_month).count()
        applied = Application.query.filter(Application.applied_date >= first_of_month).count()
        selected = Application.query.filter(
            Application.applied_date >= first_of_month,
            Application.status == "selected",
        ).count()

        html = f"""<html><body style="font-family:Arial">
<h2>Monthly Placement Activity Report</h2>
<p>Generated: {datetime.now():%Y-%m-%d %H:%M}</p>
<table border="1" cellpadding="8" cellspacing="0">
  <tr><th>Metric</th><th>Value</th></tr>
  <tr><td>Drives conducted this month</td><td>{drives_count}</td></tr>
  <tr><td>Students applied this month</td><td>{applied}</td></tr>
  <tr><td>Students selected this month</td><td>{selected}</td></tr>
</table></body></html>"""

        path = os.path.join(REPORT_DIR, f"report_{date.today():%Y_%m}.html")
        with open(path, "w") as f:
            f.write(html)

        admin = User.query.filter_by(role="admin").first()
        _notify(f"Monthly report generated and emailed to {admin.email if admin else 'admin'}: {path}")
        return path


@celery.task(name="tasks.export_applications_csv")
def export_applications_csv(student_id):
    """Async batch job: export one student's application history to CSV."""
    with flask_app.app_context():
        apps = Application.query.filter_by(student_id=student_id).all()
        ts = datetime.now().strftime("%Y%m%d_%H%M%S")
        filename = f"applications_student_{student_id}_{ts}.csv"
        path = os.path.join(EXPORT_DIR, filename)

        with open(path, "w", newline="") as f:
            writer = csv.writer(f)
            writer.writerow(["Student ID", "Company Name", "Drive Title",
                             "Application Status", "Applied Date"])
            for a in apps:
                writer.writerow([
                    a.student_id,
                    a.drive.company.company_name if a.drive and a.drive.company else "",
                    a.drive.job_title if a.drive else "",
                    a.status,
                    a.applied_date.isoformat() if a.applied_date else "",
                ])

        _notify(f"CSV export ready for student {student_id}: {filename}")
        return filename
