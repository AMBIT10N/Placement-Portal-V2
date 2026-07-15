from functools import wraps
from flask import jsonify
from flask_jwt_extended import verify_jwt_in_request, get_jwt, get_jwt_identity
from extensions import cache
from models import User


def role_required(*roles):
    """Restrict an endpoint to the given role(s) and block inactive accounts."""
    def wrapper(fn):
        @wraps(fn)
        def decorated(*args, **kwargs):
            verify_jwt_in_request()
            claims = get_jwt()
            if claims.get("role") not in roles:
                return jsonify({"msg": "Forbidden: insufficient role"}), 403
            user = current_user()
            if not user or not user.active:
                return jsonify({"msg": "Account not found or deactivated"}), 403
            return fn(*args, **kwargs)
        return decorated
    return wrapper


def current_user():
    return User.query.get(int(get_jwt_identity()))


# Redis-backed cache helpers that fail gracefully if Redis is down,
# so the app is still browsable during a demo without Redis running.
def cache_get(key):
    try:
        return cache.get(key)
    except Exception:
        return None


def cache_set(key, value, timeout=60):
    try:
        cache.set(key, value, timeout=timeout)
    except Exception:
        pass


def cache_clear(*keys):
    for k in keys:
        try:
            cache.delete(k)
        except Exception:
            pass
