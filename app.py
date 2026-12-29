
from flask import Flask, render_template, send_from_directory, request, jsonify
from models import db, Employee, Attendance, Leave
from datetime import datetime, date

app = Flask(
    __name__,
    template_folder="frontend",
    static_folder="frontend"
)

# Database configuration
app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///hrms.db"
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

db.init_app(app)

# Create database tables
with app.app_context():
    db.create_all()


# ===============================
# HOMEPAGE
# ===============================

@app.route("/")
def home():
    return render_template("index.html")


@app.route("/<path:filename>")
def static_files(filename):
    return send_from_directory("frontend", filename)


# ===============================
# EMPLOYEE MANAGEMENT
# ===============================

@app.route("/employees", methods=["POST"])
def add_employee():
    data = request.get_json()

    new_employee = Employee(
        employee_id=data["employee_id"],
        name=data["name"],
        email=data["email"],
        department=data["department"],
        designation=data["designation"]
    )

    db.session.add(new_employee)
    db.session.commit()

    return jsonify({
        "message": "Employee added successfully!"
    }), 201


@app.route("/employees", methods=["GET"])
def get_employees():
    employees = Employee.query.all()

    employee_list = []

    for employee in employees:
        employee_list.append({
            "id": employee.id,
            "employee_id": employee.employee_id,
            "name": employee.name,
            "email": employee.email,
            "department": employee.department,
            "designation": employee.designation
        })

    return jsonify(employee_list)


# ===============================
# ATTENDANCE MANAGEMENT
# ===============================

@app.route("/attendance/checkin", methods=["POST"])
def check_in():
    data = request.get_json()
    employee_id = data.get("employee_id")

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:
        return jsonify({"error": "Employee not found"}), 404

    today = date.today()

    existing = Attendance.query.filter_by(
        employee_id=employee_id,
        attendance_date=today
    ).first()

    if existing:
        return jsonify({
            "error": "Attendance already marked today"
        }), 400

    attendance = Attendance(
        employee_id=employee_id,
        check_in=datetime.now(),
        attendance_date=today
    )

    db.session.add(attendance)
    db.session.commit()

    return jsonify({
        "message": "Check-in successful!"
    }), 201


@app.route("/attendance/checkout", methods=["POST"])
def check_out():
    data = request.get_json()
    employee_id = data.get("employee_id")

    attendance = Attendance.query.filter_by(
        employee_id=employee_id,
        attendance_date=date.today()
    ).first()

    if not attendance:
        return jsonify({
            "error": "Please check in first"
        }), 404

    if attendance.check_out:
        return jsonify({
            "error": "Already checked out today"
        }), 400

    attendance.check_out = datetime.now()
    db.session.commit()

    return jsonify({
        "message": "Check-out successful!"
    })


@app.route("/attendance", methods=["GET"])
def get_attendance():
    records = Attendance.query.order_by(
        Attendance.attendance_date.desc()
    ).all()

    attendance_list = []

    for record in records:
        employee = Employee.query.filter_by(
            employee_id=record.employee_id
        ).first()

        attendance_list.append({
            "employee_id": record.employee_id,
            "employee_name": employee.name if employee else "Unknown",
            "attendance_date": record.attendance_date.strftime("%Y-%m-%d"),
            "check_in": record.check_in.strftime("%H:%M:%S") if record.check_in else "",
            "check_out": record.check_out.strftime("%H:%M:%S") if record.check_out else "",
            "status": "Present"
        })

    return jsonify(attendance_list)


# ===============================
# LEAVE MANAGEMENT
# ===============================

# Submit leave request
@app.route("/leaves", methods=["POST"])
def apply_leave():
    data = request.get_json()

    employee_id = data.get("employee_id")
    start_date = data.get("start_date")
    end_date = data.get("end_date")
    reason = data.get("reason")

    if not all([employee_id, start_date, end_date, reason]):
        return jsonify({
            "error": "Please provide all leave details"
        }), 400

    employee = Employee.query.filter_by(
        employee_id=employee_id
    ).first()

    if not employee:
        return jsonify({
            "error": "Employee not found"
        }), 404

    try:
        start = date.fromisoformat(start_date)
        end = date.fromisoformat(end_date)
    except ValueError:
        return jsonify({
            "error": "Invalid date format"
        }), 400

    if end < start:
        return jsonify({
            "error": "End date cannot be before start date"
        }), 400

    leave = Leave(
        employee_id=employee_id,
        start_date=start,
        end_date=end,
        reason=reason,
        status="Pending"
    )

    db.session.add(leave)
    db.session.commit()

    return jsonify({
        "message": "Leave request submitted successfully!"
    }), 201


# Get all leave requests
@app.route("/leaves", methods=["GET"])
def get_leaves():
    leaves = Leave.query.order_by(
        Leave.applied_on.desc()
    ).all()

    leave_list = []

    for leave in leaves:
        employee = Employee.query.filter_by(
            employee_id=leave.employee_id
        ).first()

        leave_list.append({
            "id": leave.id,
            "employee_id": leave.employee_id,
            "employee_name": employee.name if employee else "Unknown",
            "start_date": leave.start_date.strftime("%Y-%m-%d"),
            "end_date": leave.end_date.strftime("%Y-%m-%d"),
            "reason": leave.reason,
            "status": leave.status,
            "applied_on": leave.applied_on.strftime("%Y-%m-%d %H:%M")
        })

    return jsonify(leave_list)


# Approve or reject leave
@app.route("/leaves/<int:leave_id>", methods=["PUT"])
def update_leave(leave_id):
    data = request.get_json()
    status = data.get("status")

    if status not in ["Approved", "Rejected"]:
        return jsonify({
            "error": "Status must be Approved or Rejected"
        }), 400

    leave = db.session.get(Leave, leave_id)

    if not leave:
        return jsonify({
            "error": "Leave request not found"
        }), 404

    if leave.status != "Pending":
        return jsonify({
            "error": "This leave request has already been processed"
        }), 400

    leave.status = status
    db.session.commit()

    return jsonify({
        "message": f"Leave request {status.lower()} successfully!"
    })


# ===============================
# START APPLICATION
# ===============================

if __name__ == "__main__":
    app.run(debug=True)
