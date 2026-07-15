from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token
from extensions import db
from models import User, StudentProfile, CompanyProfile

auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


@auth_bp.post("/register")
def register():
    data = request.get_json() or {}
    role = data.get("role")
    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""

    # Only students and companies can self-register (no admin registration)
    if role not in ("student", "company"):
        return jsonify({"msg": "role must be 'student' or 'company'"}), 400
    if not username or not email or not password:
        return jsonify({"msg": "username, email and password are required"}), 400
    if User.query.filter((User.username == username) | (User.email == email)).first():
        return jsonify({"msg": "username or email already exists"}), 409

    user = User(username=username, email=email, role=role)
    user.set_password(password)
    db.session.add(user)
    db.session.flush()  # assigns user.id

    if role == "student":
        db.session.add(StudentProfile(
            user_id=user.id,
            name=data.get("name") or username,
            branch=data.get("branch") or "",
            cgpa=float(data.get("cgpa") or 0),
            grad_year=int(data.get("grad_year") or 0),
            resume_url=data.get("resume_url") or "",
        ))
    else:  # company - starts as pending approval
        db.session.add(CompanyProfile(
            user_id=user.id,
            company_name=data.get("company_name") or username,
            hr_contact=data.get("hr_contact") or "",
            website=data.get("website") or "",
            description=data.get("description") or "",
            approval_status="pending",
        ))

    db.session.commit()
    return jsonify({"msg": "registered successfully"}), 201


@auth_bp.post("/login")
def login():
    data = request.get_json() or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    user = User.query.filter_by(username=username).first()
    if not user or not user.check_password(password):
        return jsonify({"msg": "invalid username or password"}), 401
    if not user.active:
        return jsonify({"msg": "account deactivated or blacklisted"}), 403

    token = create_access_token(identity=str(user.id),
                                additional_claims={"role": user.role})
    return jsonify({
        "access_token": token,
        "role": user.role,
        "username": user.username,
    })
