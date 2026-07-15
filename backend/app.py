import os
from flask import Flask, send_from_directory
from flask_cors import CORS
from config import Config
from extensions import db, jwt, cache
from models import User  # noqa: F401  (ensures models are registered)

# Serve the Vue frontend (sibling folder) so one command runs the whole app
FRONTEND_DIR = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "frontend"
)


def create_app():
    app = Flask(__name__, static_folder=FRONTEND_DIR, static_url_path="")
    app.config.from_object(Config)

    CORS(app)          # allow the Vue dev server / Live Server to call the API
    db.init_app(app)
    jwt.init_app(app)
    cache.init_app(app)

    from routes.auth import auth_bp
    from routes.admin import admin_bp
    from routes.company import company_bp
    from routes.student import student_bp
    app.register_blueprint(auth_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(company_bp)
    app.register_blueprint(student_bp)

    @app.route("/")
    def index():
        return send_from_directory(FRONTEND_DIR, "index.html")

    with app.app_context():
        db.create_all()      # create tables programmatically
        seed_admin(app)      # create the single admin if missing

    return app


def seed_admin(app):
    if not User.query.filter_by(role="admin").first():
        admin = User(
            username=app.config["ADMIN_USERNAME"],
            email=app.config["ADMIN_EMAIL"],
            role="admin",
        )
        admin.set_password(app.config["ADMIN_PASSWORD"])
        db.session.add(admin)
        db.session.commit()
        print(f"[seed] admin created -> username: {app.config['ADMIN_USERNAME']} "
              f"password: {app.config['ADMIN_PASSWORD']}")


if __name__ == "__main__":
    application = create_app()
    application.run(debug=True, port=5000)
