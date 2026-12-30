
from flask import (
    Flask,
    request,
    jsonify,
    send_from_directory,
    session
)

from models import db, Employee, User, Attendance, Leave

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

from functools import wraps
from datetime import datetime, date
import secrets
import os


# ==========================================
# 1. FLASK APPLICATION CONFIGURATION
# ==========================================

app = Flask(__name__, static_folder=None)

app.config["SECRET_KEY"] = os.environ.get(
    "SECRET_KEY",
    "development-only-change-this-secret-key"
)

app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///hrms.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"

db.init_app(app)


# ==========================================
# 2. DATABASE INITIALIZATION
# ==========================================

with app.app_context():

    db.create_all()

    # Create initial HR account if it does not exist

    existing_hr = User.query.filter_by(
        email="hr@minihrms.local"
    ).first()

    if not existing_hr:

        initial_password = secrets.token_urlsafe(16)

        hr_user = User(
            email="hr@minihrms.local",
            password_hash=generate_password_hash(
                initial_password
            ),
            role="hr",
            employee_id=None
        )

        db.session.add(hr_user)
        db.session.commit()

        print("\nINITIAL HR ACCOUNT CREATED")
        print("Email: hr@minihrms.local")
        print("Password:", initial_password)
        print("Role: HR")
        print("Save this password securely.\n")


# ==========================================
# 3. AUTHENTICATION DECORATORS
# ==========================================

def login_required(func):

    @wraps(func)
    def wrapper(*args, **kwargs):

        if "user_id" not in session:

            return jsonify({
                "error": "Please log in first"
            }), 401

        return func(*args, **kwargs)

    return wrapper


def role_required(*allowed_roles):

    def decorator(func):

        @wraps(func)
        def wrapper(*args, **kwargs):

            if session.get("role") not in allowed_roles:

                return jsonify({
                    "error": "You do not have permission"
                }), 403

            return func(*args, **kwargs)

        return wrapper

    return decorator


# ==========================================
# 4. FRONTEND ROUTES
# ==========================================

@app.route("/")
def home():

    return send_from_directory(
        "frontend",
        "index.html"
    )


@app.route("/<path:filename>")
def frontend_files(filename):

    return send_from_directory(
        "frontend",
        filename
    )


# ==========================================
# 5. LOGIN API
# ==========================================

@app.route("/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = data.get("email", "").strip().lower()
    password = data.get("password", "")

    if not email or not password:

        return jsonify({
            "error": "Email and password are required"
        }), 400

    user = User.query.filter_by(
        email=email
    ).first()

    if not user:

        return jsonify({
            "error": "Invalid email or password"
        }), 401

    if not check_password_hash(
        user.password_hash,
        password
    ):

        return jsonify({
            "error": "Invalid email or password"
        }), 401

    session.clear()

    session["user_id"] = user.id
    session["email"] = user.email
    session["role"] = user.role
    session["employee_id"] = user.employee_id

    return jsonify({
        "message": "Login successful",
        "role": user.role,
        "email": user.email,
        "employee_id": user.employee_id
    }), 200


# ==========================================
# 6. LOGOUT API
# ==========================================

@app.route("/logout", methods=["POST"])
@login_required
def logout():

    session.clear()

    return jsonify({
        "message": "Logged out successfully"
    }), 200


# ==========================================
# 7. CURRENT USER API
# ==========================================

@app.route("/auth/me", methods=["GET"])
@login_required
def current_user():

    return jsonify({
        "user_id": session["user_id"],
        "email": session["email"],
        "role": session["role"],
        "employee_id": session.get("employee_id")
    }), 200


# ==========================================
# 8. EMPLOYEE PERSONAL PROFILE API
# EMPLOYEE CAN VIEW ONLY OWN PROFILE
# ==========================================

@app.route("/employee/me", methods=["GET"])
@login_required
@role_required("employee")
def get_my_profile():

    employee_id = session.get("employee_id")

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee profile not found"
        }), 404

    return jsonify({
        "employee_id": employee.employee_id,
        "name": employee.name,
        "email": employee.email,
        "department": employee.department,
        "designation": employee.designation
    }), 200


# ==========================================
# 9. CREATE EMPLOYEE LOGIN ACCOUNT
# HR ONLY
# ==========================================

@app.route("/users/create-employee", methods=["POST"])
@login_required
@role_required("hr")
def create_employee_user():

    data = request.get_json(silent=True) or {}

    employee_id = data.get("employee_id", "").strip()
    email = data.get("email", "").strip().lower()

    if not employee_id or not email:

        return jsonify({
            "error": "Employee ID and email are required"
        }), 400

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee does not exist"
        }), 404

    if employee.email.lower() != email:

        return jsonify({
            "error": "Email does not match employee record"
        }), 400

    existing_user = User.query.filter_by(
        email=email
    ).first()

    if existing_user:

        return jsonify({
            "error": "Login account already exists"
        }), 409

    temporary_password = secrets.token_urlsafe(12)

    new_user = User(
        email=email,
        password_hash=generate_password_hash(
            temporary_password
        ),
        role="employee",
        employee_id=employee_id
    )

    db.session.add(new_user)
    db.session.commit()

    return jsonify({
        "message": "Employee login account created",
        "email": email,
        "temporary_password": temporary_password
    }), 201


# ==========================================
# 10. REGISTER EMPLOYEE
# HR ONLY
# ==========================================

@app.route("/employees", methods=["POST"])
@login_required
@role_required("hr")
def add_employee():

    data = request.get_json(silent=True) or {}

    employee_id = data.get("employee_id", "").strip()
    name = data.get("name", "").strip()
    email = data.get("email", "").strip().lower()
    department = data.get("department", "").strip()
    designation = data.get("designation", "").strip()

    if not all([
        employee_id,
        name,
        email,
        department,
        designation
    ]):

        return jsonify({
            "error": "All employee fields are required"
        }), 400

    if Employee.query.filter_by(
        employee_id=employee_id
    ).first():

        return jsonify({
            "error": "Employee ID already exists"
        }), 409

    if Employee.query.filter_by(
        email=email
    ).first():

        return jsonify({
            "error": "Email already exists"
        }), 409

    employee = Employee(
        employee_id=employee_id,
        name=name,
        email=email,
        department=department,
        designation=designation
    )

    db.session.add(employee)
    db.session.commit()

    return jsonify({
        "message": "Employee registered successfully"
    }), 201


# ==========================================
# 11. VIEW ALL EMPLOYEES
# HR ONLY
# ==========================================

@app.route("/employees", methods=["GET"])
@login_required
@role_required("hr")
def get_employees():

    employees = Employee.query.all()

    result = []

    for employee in employees:

        result.append({
            "employee_id": employee.employee_id,
            "name": employee.name,
            "email": employee.email,
            "department": employee.department,
            "designation": employee.designation
        })

    return jsonify(result), 200


# ==========================================
# 12. UPDATE EMPLOYEE
# HR ONLY
# ==========================================

@app.route("/employees/<string:employee_id>", methods=["PUT"])
@login_required
@role_required("hr")
def update_employee(employee_id):

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee not found"
        }), 404

    data = request.get_json(silent=True) or {}

    employee.name = data.get("name", employee.name).strip()
    employee.email = data.get("email", employee.email).strip().lower()
    employee.department = data.get(
        "department",
        employee.department
    ).strip()
    employee.designation = data.get(
        "designation",
        employee.designation
    ).strip()

    db.session.commit()

    return jsonify({
        "message": "Employee updated successfully"
    }), 200


# ==========================================
# 13. DELETE EMPLOYEE
# HR ONLY
# ==========================================

@app.route("/employees/<string:employee_id>", methods=["DELETE"])
@login_required
@role_required("hr")
def delete_employee(employee_id):

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee not found"
        }), 404

    # Do not delete employees who have attendance,
    # leave records, or login accounts.

    has_attendance = Attendance.query.filter_by(
        employee_id=employee_id
    ).first()

    has_leave = Leave.query.filter_by(
        employee_id=employee_id
    ).first()

    has_user = User.query.filter_by(
        employee_id=employee_id
    ).first()

    if has_attendance or has_leave or has_user:

        return jsonify({
            "error": "Cannot delete employee because related records exist"
        }), 409

    db.session.delete(employee)
    db.session.commit()

    return jsonify({
        "message": "Employee deleted successfully"
    }), 200


# ==========================================
# 14. ATTENDANCE CHECK-IN
# HR AND EMPLOYEE
# ==========================================

@app.route("/attendance/checkin", methods=["POST"])
@login_required
@role_required("hr", "employee")
def check_in():

    data = request.get_json(silent=True) or {}

    if session["role"] == "employee":

        employee_id = session.get("employee_id")

    else:

        employee_id = data.get("employee_id", "").strip()

    if not employee_id:

        return jsonify({
            "error": "Employee ID is required"
        }), 400

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee not found"
        }), 404

    today = date.today()

    attendance = Attendance.query.filter_by(
        employee_id=employee_id,
        attendance_date=today
    ).first()

    if attendance:

        return jsonify({
            "error": "Attendance already marked today"
        }), 409

    attendance = Attendance(
        employee_id=employee_id,
        check_in=datetime.now(),
        attendance_date=today
    )

    db.session.add(attendance)
    db.session.commit()

    return jsonify({
        "message": "Check-in successful"
    }), 201


# ==========================================
# 15. ATTENDANCE CHECK-OUT
# HR AND EMPLOYEE
# ==========================================

@app.route("/attendance/checkout", methods=["POST"])
@login_required
@role_required("hr", "employee")
def check_out():

    data = request.get_json(silent=True) or {}

    if session["role"] == "employee":

        employee_id = session.get("employee_id")

    else:

        employee_id = data.get("employee_id", "").strip()

    if not employee_id:

        return jsonify({
            "error": "Employee ID is required"
        }), 400

    today = date.today()

    attendance = Attendance.query.filter_by(
        employee_id=employee_id,
        attendance_date=today
    ).first()

    if not attendance:

        return jsonify({
            "error": "Check-in record not found"
        }), 404

    if attendance.check_out:

        return jsonify({
            "error": "Already checked out"
        }), 409

    attendance.check_out = datetime.now()

    db.session.commit()

    return jsonify({
        "message": "Check-out successful"
    }), 200


# ==========================================
# 16. VIEW ATTENDANCE
# HR SEES ALL
# EMPLOYEE SEES OWN
# ==========================================

@app.route("/attendance", methods=["GET"])
@login_required
@role_required("hr", "employee")
def get_attendance():

    if session["role"] == "employee":

        attendance_records = Attendance.query.filter_by(
            employee_id=session.get("employee_id")
        ).all()

    else:

        attendance_records = Attendance.query.all()

    result = []

    for record in attendance_records:

        employee = Employee.query.filter_by(
            employee_id=record.employee_id
        ).first()

        result.append({
            "employee_id": record.employee_id,
            "employee_name": employee.name if employee else "",
            "attendance_date": str(record.attendance_date),
            "check_in": str(record.check_in) if record.check_in else "",
            "check_out": str(record.check_out) if record.check_out else "",
            "status": "Present"
        })

    return jsonify(result), 200


# ==========================================
# 17. APPLY FOR LEAVE
# HR AND EMPLOYEE
# ==========================================

@app.route("/leaves", methods=["POST"])
@login_required
@role_required("hr", "employee")
def apply_leave():

    data = request.get_json(silent=True) or {}

    if session["role"] == "employee":

        employee_id = session.get("employee_id")

    else:

        employee_id = data.get("employee_id", "").strip()

    if not employee_id:

        return jsonify({
            "error": "Employee ID is required"
        }), 400

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:

        return jsonify({
            "error": "Employee not found"
        }), 404

    try:

        start_date = date.fromisoformat(
            data.get("start_date", "")
        )

        end_date = date.fromisoformat(
            data.get("end_date", "")
        )

    except (ValueError, TypeError):

        return jsonify({
            "error": "Invalid leave dates"
        }), 400

    if end_date < start_date:

        return jsonify({
            "error": "End date cannot be before start date"
        }), 400

    reason = data.get("reason", "").strip()

    if not reason:

        return jsonify({
            "error": "Leave reason is required"
        }), 400

    leave = Leave(
        employee_id=employee_id,
        start_date=start_date,
        end_date=end_date,
        reason=reason,
        status="Pending"
    )

    db.session.add(leave)
    db.session.commit()

    return jsonify({
        "message": "Leave request submitted successfully"
    }), 201


# ==========================================
# 18. VIEW LEAVES
# HR SEES ALL
# EMPLOYEE SEES OWN
# ==========================================

@app.route("/leaves", methods=["GET"])
@login_required
@role_required("hr", "employee")
def get_leaves():

    if session["role"] == "employee":

        leaves = Leave.query.filter_by(
            employee_id=session.get("employee_id")
        ).all()

    else:

        leaves = Leave.query.all()

    result = []

    for leave in leaves:

        employee = Employee.query.filter_by(
            employee_id=leave.employee_id
        ).first()

        result.append({
            "id": leave.id,
            "employee_id": leave.employee_id,
            "employee_name": employee.name if employee else "",
            "start_date": str(leave.start_date),
            "end_date": str(leave.end_date),
            "reason": leave.reason,
            "status": leave.status,
            "applied_on": str(leave.applied_on)
        })

    return jsonify(result), 200


# ==========================================
# 19. APPROVE OR REJECT LEAVE
# HR ONLY
# ==========================================

@app.route("/leaves/<int:leave_id>", methods=["PUT"])
@login_required
@role_required("hr")
def update_leave(leave_id):

    leave = db.session.get(Leave, leave_id)

    if not leave:

        return jsonify({
            "error": "Leave request not found"
        }), 404

    data = request.get_json(silent=True) or {}

    status = data.get("status", "").strip()

    if status not in ["Approved", "Rejected"]:

        return jsonify({
            "error": "Status must be Approved or Rejected"
        }), 400

    leave.status = status

    db.session.commit()

    return jsonify({
        "message": "Leave status updated successfully"
    }), 200


# ==========================================
# 20. RUN APPLICATION
# ==========================================

if __name__ == "__main__":

    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )
