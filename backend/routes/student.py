import os
from flask import Blueprint, request, jsonify, send_from_directory, current_app
from celery.result import AsyncResult
from extensions import db
from models import StudentProfile, Drive, Application
from utils import role_required, current_user, cache_get, cache_set
from celery_app import celery

student_bp = Blueprint("student", __name__, url_prefix="/api/student")

EXPORT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "exports")
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
ALLOWED_RESUME = {"pdf", "doc", "docx"}


def _profile():
    return StudentProfile.query.get(current_user().id)


def _is_eligible(student, drive):
    if drive.min_cgpa and (student.cgpa or 0) < drive.min_cgpa:
        return False
    if drive.eligible_branch and drive.eligible_branch not in ("", "Any") \
            and student.branch != drive.eligible_branch:
        return False
    if drive.eligible_year and student.grad_year != drive.eligible_year:
        return False
    return True


@student_bp.get("/me")
@role_required("student")
def me():
    return jsonify(_profile().to_dict())


@student_bp.put("/me")
@role_required("student")
def update_me():
    p = _profile()
    data = request.get_json() or {}
    p.name = data.get("name", p.name)
    p.branch = data.get("branch", p.branch)
    p.cgpa = float(data.get("cgpa", p.cgpa) or 0)
    p.grad_year = int(data.get("grad_year", p.grad_year) or 0)
    p.resume_url = data.get("resume_url", p.resume_url)
    db.session.commit()
    return jsonify({"msg": "profile updated", "profile": p.to_dict()})


# --- Resume file upload / view ---

@student_bp.post("/resume")
@role_required("student")
def upload_resume():
    file = request.files.get("resume")
    if not file or file.filename == "":
        return jsonify({"msg": "no file provided"}), 400
    ext = file.filename.rsplit(".", 1)[-1].lower() if "." in file.filename else ""
    if ext not in ALLOWED_RESUME:
        return jsonify({"msg": "only PDF, DOC or DOCX files are allowed"}), 400

    uid = current_user().id
    filename = f"resume_student_{uid}.{ext}"
    # remove any previous resume for this student (possibly a different extension)
    for old in os.listdir(UPLOAD_DIR):
        if old.startswith(f"resume_student_{uid}."):
            try:
                os.remove(os.path.join(UPLOAD_DIR, old))
            except OSError:
                pass
    file.save(os.path.join(UPLOAD_DIR, filename))

    p = _profile()
    p.resume_url = filename
    db.session.commit()
    return jsonify({"msg": "resume uploaded", "resume_url": filename})


def _can_view_resume(viewer, student_id):
    if viewer.role == "admin":
        return True
    if viewer.role == "student":
        return viewer.id == student_id
    if viewer.role == "company":
        # a company may view resumes only of students who applied to its drives
        return (db.session.query(Application.id)
                .join(Drive, Application.drive_id == Drive.id)
                .filter(Application.student_id == student_id,
                        Drive.company_id == viewer.id).first() is not None)
    return False


@student_bp.get("/resume/<int:student_id>")
@role_required("student", "company", "admin")
def view_resume(student_id):
    if not _can_view_resume(current_user(), student_id):
        return jsonify({"msg": "forbidden"}), 403
    profile = StudentProfile.query.get_or_404(student_id)
    if not profile.resume_url:
        return jsonify({"msg": "no resume uploaded"}), 404
    return send_from_directory(UPLOAD_DIR, profile.resume_url, as_attachment=False)


@student_bp.get("/drives")
@role_required("student")
def drives():
    student = _profile()
    q = (request.args.get("q") or "").strip().lower()
    only_eligible = request.args.get("eligible") == "1"

    cache_key = "approved_drives"
    approved = cache_get(cache_key)
    if approved is None:
        approved = [d.to_dict() for d in Drive.query.filter_by(status="approved").all()]
        cache_set(cache_key, approved, timeout=30)  # cache with expiry

    # Attach eligibility + applied flag per student (not cached, cheap)
    applied_ids = {a.drive_id for a in student.applications}
    result = []
    for d in approved:
        if q and q not in d["job_title"].lower() and q not in (d["company_name"] or "").lower():
            continue
        drive_obj = Drive.query.get(d["id"])
        eligible = _is_eligible(student, drive_obj)
        if only_eligible and not eligible:
            continue
        row = dict(d)
        row["eligible"] = eligible
        row["applied"] = d["id"] in applied_ids
        result.append(row)
    return jsonify(result)


@student_bp.post("/drives/<int:did>/apply")
@role_required("student")
def apply(did):
    student = _profile()
    drive = Drive.query.get_or_404(did)
    if drive.status != "approved":
        return jsonify({"msg": "drive is not open for applications"}), 400
    # Prevent duplicate applications
    if Application.query.filter_by(student_id=student.user_id, drive_id=did).first():
        return jsonify({"msg": "you already applied to this drive"}), 409
    # Eligibility validation
    if not _is_eligible(student, drive):
        return jsonify({"msg": "you do not meet the eligibility criteria"}), 403

    db.session.add(Application(student_id=student.user_id, drive_id=did, status="applied"))
    db.session.commit()
    return jsonify({"msg": "applied successfully"}), 201


@student_bp.get("/applications")
@role_required("student")
def applications():
    apps = Application.query.filter_by(student_id=current_user().id) \
        .order_by(Application.id.desc()).all()
    return jsonify([a.to_dict() for a in apps])


# --- User-triggered async job: export applications as CSV ---

@student_bp.post("/export")
@role_required("student")
def export():
    task = celery.send_task("tasks.export_applications_csv", args=[current_user().id])
    return jsonify({"task_id": task.id, "msg": "export started"}), 202


@student_bp.get("/export/<task_id>")
@role_required("student")
def export_status(task_id):
    res = AsyncResult(task_id, app=celery)
    if res.successful():
        return jsonify({"state": "SUCCESS", "filename": res.result})
    if res.failed():
        return jsonify({"state": "FAILURE"})
    return jsonify({"state": res.state})  # PENDING / STARTED


@student_bp.get("/download/<path:filename>")
@role_required("student")
def download(filename):
    # only allow a student to download their own export files
    if not filename.startswith(f"applications_student_{current_user().id}_"):
        return jsonify({"msg": "forbidden"}), 403
    return send_from_directory(EXPORT_DIR, filename, as_attachment=True)
