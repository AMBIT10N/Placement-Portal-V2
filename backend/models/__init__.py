from datetime import datetime, date
from werkzeug.security import generate_password_hash, check_password_hash
from extensions import db


class User(db.Model):
    """Unified user model. role differentiates admin | company | student."""
    __tablename__ = "users"
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False)          # admin | company | student
    active = db.Column(db.Boolean, default=True, nullable=False)  # False => blacklisted/deactivated
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    student = db.relationship("StudentProfile", backref="user",
                              uselist=False, cascade="all, delete-orphan")
    company = db.relationship("CompanyProfile", backref="user",
                              uselist=False, cascade="all, delete-orphan")

    def set_password(self, pw):
        self.password_hash = generate_password_hash(pw)

    def check_password(self, pw):
        return check_password_hash(self.password_hash, pw)


class StudentProfile(db.Model):
    __tablename__ = "student_profiles"
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), primary_key=True)
    name = db.Column(db.String(120))
    branch = db.Column(db.String(80))
    cgpa = db.Column(db.Float, default=0.0)
    grad_year = db.Column(db.Integer)
    resume_url = db.Column(db.String(255))

    applications = db.relationship("Application", backref="student",
                                   cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "user_id": self.user_id,
            "username": self.user.username,
            "email": self.user.email,
            "active": self.user.active,
            "name": self.name,
            "branch": self.branch,
            "cgpa": self.cgpa,
            "grad_year": self.grad_year,
            "resume_url": self.resume_url,
        }


class CompanyProfile(db.Model):
    __tablename__ = "company_profiles"
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), primary_key=True)
    company_name = db.Column(db.String(120))
    hr_contact = db.Column(db.String(120))
    website = db.Column(db.String(255))
    description = db.Column(db.Text)
    approval_status = db.Column(db.String(20), default="pending")  # pending | approved | rejected

    drives = db.relationship("Drive", backref="company", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "user_id": self.user_id,
            "username": self.user.username,
            "email": self.user.email,
            "active": self.user.active,
            "company_name": self.company_name,
            "hr_contact": self.hr_contact,
            "website": self.website,
            "description": self.description,
            "approval_status": self.approval_status,
        }


class Drive(db.Model):
    __tablename__ = "drives"
    id = db.Column(db.Integer, primary_key=True)
    company_id = db.Column(db.Integer, db.ForeignKey("company_profiles.user_id"), nullable=False)
    job_title = db.Column(db.String(120), nullable=False)
    job_description = db.Column(db.Text)
    salary = db.Column(db.Integer, default=0)
    location = db.Column(db.String(120))
    eligible_branch = db.Column(db.String(80), default="")   # "" or "Any" => all branches
    min_cgpa = db.Column(db.Float, default=0.0)
    eligible_year = db.Column(db.Integer, default=0)          # 0 => any year
    deadline = db.Column(db.Date)
    status = db.Column(db.String(20), default="pending")     # pending | approved | closed
    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    applications = db.relationship("Application", backref="drive", cascade="all, delete-orphan")

    def to_dict(self):
        return {
            "id": self.id,
            "company_id": self.company_id,
            "company_name": self.company.company_name if self.company else "",
            "job_title": self.job_title,
            "job_description": self.job_description,
            "salary": self.salary,
            "location": self.location,
            "eligible_branch": self.eligible_branch or "Any",
            "min_cgpa": self.min_cgpa,
            "eligible_year": self.eligible_year,
            "deadline": self.deadline.isoformat() if self.deadline else None,
            "status": self.status,
            "applicant_count": len(self.applications),
        }


class Application(db.Model):
    __tablename__ = "applications"
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("student_profiles.user_id"), nullable=False)
    drive_id = db.Column(db.Integer, db.ForeignKey("drives.id"), nullable=False)
    status = db.Column(db.String(20), default="applied")     # applied | shortlisted | selected | rejected
    applied_date = db.Column(db.Date, default=date.today)

    # A student can apply to a drive only once
    __table_args__ = (db.UniqueConstraint("student_id", "drive_id", name="uq_student_drive"),)

    def to_dict(self):
        return {
            "id": self.id,
            "student_id": self.student_id,
            "student_name": self.student.name if self.student else "",
            "drive_id": self.drive_id,
            "drive_title": self.drive.job_title if self.drive else "",
            "company_name": self.drive.company.company_name if self.drive and self.drive.company else "",
            "status": self.status,
            "applied_date": self.applied_date.isoformat() if self.applied_date else None,
        }
