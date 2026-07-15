from datetime import datetime
from flask import Blueprint, request, jsonify
from extensions import db
from models import CompanyProfile, Drive, Application
from utils import role_required, current_user, cache_clear

company_bp = Blueprint("company", __name__, url_prefix="/api/company")


def _profile():
    return CompanyProfile.query.get(current_user().id)


@company_bp.get("/me")
@role_required("company")
def me():
    return jsonify(_profile().to_dict())


@company_bp.get("/drives")
@role_required("company")
def my_drives():
    drives = Drive.query.filter_by(company_id=current_user().id).order_by(Drive.id.desc()).all()
    return jsonify([d.to_dict() for d in drives])


@company_bp.post("/drives")
@role_required("company")
def create_drive():
    profile = _profile()
    # Companies can create drives only after admin approval
    if profile.approval_status != "approved":
        return jsonify({"msg": "your company is not approved yet"}), 403

    data = request.get_json() or {}
    if not (data.get("job_title") or "").strip():
        return jsonify({"msg": "job_title is required"}), 400

    deadline = None
    if data.get("deadline"):
        try:
            deadline = datetime.strptime(data["deadline"], "%Y-%m-%d").date()
        except ValueError:
            return jsonify({"msg": "deadline must be YYYY-MM-DD"}), 400

    drive = Drive(
        company_id=profile.user_id,
        job_title=data["job_title"].strip(),
        job_description=data.get("job_description", ""),
        salary=int(data.get("salary") or 0),
        location=data.get("location", ""),
        eligible_branch=data.get("eligible_branch", ""),
        min_cgpa=float(data.get("min_cgpa") or 0),
        eligible_year=int(data.get("eligible_year") or 0),
        deadline=deadline,
        status="pending",  # needs admin approval
    )
    db.session.add(drive)
    db.session.commit()
    cache_clear("admin_stats")
    return jsonify({"msg": "drive created, pending admin approval", "drive": drive.to_dict()}), 201


@company_bp.get("/drives/<int:did>/applications")
@role_required("company")
def drive_applications(did):
    drive = Drive.query.get_or_404(did)
    if drive.company_id != current_user().id:
        return jsonify({"msg": "not your drive"}), 403
    apps = []
    for a in drive.applications:
        d = a.to_dict()
        d["branch"] = a.student.branch
        d["cgpa"] = a.student.cgpa
        d["resume_url"] = a.student.resume_url
        apps.append(d)
    return jsonify(apps)


@company_bp.patch("/applications/<int:aid>")
@role_required("company")
def update_application(aid):
    app_rec = Application.query.get_or_404(aid)
    if app_rec.drive.company_id != current_user().id:
        return jsonify({"msg": "not your applicant"}), 403
    new_status = (request.get_json() or {}).get("status")
    if new_status not in ("applied", "shortlisted", "selected", "rejected"):
        return jsonify({"msg": "invalid status"}), 400
    app_rec.status = new_status
    db.session.commit()
    cache_clear("admin_stats")
    return jsonify({"msg": "status updated", "status": new_status})
