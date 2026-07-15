from flask import Blueprint, request, jsonify
from extensions import db
from models import User, StudentProfile, CompanyProfile, Drive, Application
from utils import role_required, cache_get, cache_set, cache_clear

admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@admin_bp.get("/stats")
@role_required("admin")
def stats():
    cached = cache_get("admin_stats")
    if cached:
        return jsonify(cached)
    data = {
        "students": User.query.filter_by(role="student").count(),
        "companies": User.query.filter_by(role="company").count(),
        "drives": Drive.query.count(),
        "applications": Application.query.count(),
        "selected": Application.query.filter_by(status="selected").count(),
    }
    cache_set("admin_stats", data, timeout=30)  # cache expires after 30s
    return jsonify(data)


@admin_bp.get("/companies")
@role_required("admin")
def companies():
    q = (request.args.get("q") or "").strip()
    query = CompanyProfile.query
    if q:
        query = query.filter(CompanyProfile.company_name.ilike(f"%{q}%"))
    return jsonify([c.to_dict() for c in query.all()])


@admin_bp.get("/students")
@role_required("admin")
def students():
    q = (request.args.get("q") or "").strip()
    query = StudentProfile.query
    if q:
        query = query.filter(StudentProfile.name.ilike(f"%{q}%"))
    return jsonify([s.to_dict() for s in query.all()])


@admin_bp.get("/drives")
@role_required("admin")
def drives():
    return jsonify([d.to_dict() for d in Drive.query.order_by(Drive.id.desc()).all()])


@admin_bp.get("/applications")
@role_required("admin")
def applications():
    return jsonify([a.to_dict() for a in Application.query.order_by(Application.id.desc()).all()])


@admin_bp.post("/companies/<int:cid>/<action>")
@role_required("admin")
def company_action(cid, action):
    company = CompanyProfile.query.get_or_404(cid)
    if action == "approve":
        company.approval_status = "approved"
    elif action == "reject":
        company.approval_status = "rejected"
    else:
        return jsonify({"msg": "action must be approve or reject"}), 400
    db.session.commit()
    cache_clear("admin_stats")
    return jsonify({"msg": f"company {action}d", "status": company.approval_status})


@admin_bp.post("/drives/<int:did>/<action>")
@role_required("admin")
def drive_action(did, action):
    drive = Drive.query.get_or_404(did)
    if action == "approve":
        drive.status = "approved"
    elif action == "reject":
        drive.status = "rejected"
    else:
        return jsonify({"msg": "action must be approve or reject"}), 400
    db.session.commit()
    cache_clear("admin_stats")
    return jsonify({"msg": f"drive {action}d", "status": drive.status})


@admin_bp.post("/users/<int:uid>/toggle-active")
@role_required("admin")
def toggle_active(uid):
    """Blacklist / deactivate or re-activate a student or company."""
    user = User.query.get_or_404(uid)
    if user.role == "admin":
        return jsonify({"msg": "cannot deactivate admin"}), 400
    user.active = not user.active
    db.session.commit()
    cache_clear("admin_stats")
    return jsonify({"msg": "updated", "active": user.active})
