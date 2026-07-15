from celery import Celery
from celery.schedules import crontab
from config import Config

celery = Celery(
    "ppa",
    broker=Config.CELERY_BROKER_URL,
    backend=Config.CELERY_RESULT_BACKEND,
)
celery.conf.timezone = "Asia/Kolkata"

# Scheduled (periodic) jobs
celery.conf.beat_schedule = {
    # Daily reminders about upcoming application deadlines (runs 08:00 daily)
    "daily-deadline-reminders": {
        "task": "tasks.daily_reminders",
        "schedule": crontab(hour=8, minute=0),
    },
    # Monthly activity report for admin (runs 06:00 on the 1st of each month)
    "monthly-activity-report": {
        "task": "tasks.monthly_report",
        "schedule": crontab(day_of_month=1, hour=6, minute=0),
    },
}
