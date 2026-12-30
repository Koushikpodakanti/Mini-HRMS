
from flask_sqlalchemy import SQLAlchemy
from datetime import datetime

db = SQLAlchemy()


# ===============================
# 1. EMPLOYEE DATABASE MODEL
# ===============================

class Employee(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    employee_id = db.Column(
        db.String(20),
        unique=True,
        nullable=False
    )

    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    department = db.Column(db.String(100), nullable=False)
    designation = db.Column(db.String(100), nullable=False)

    def __repr__(self):
        return f"<Employee {self.name}>"


# ===============================
# 2. USER LOGIN DATABASE MODEL
# ===============================

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    email = db.Column(
        db.String(120),
        unique=True,
        nullable=False
    )

    password_hash = db.Column(
        db.String(255),
        nullable=False
    )

    role = db.Column(
        db.String(20),
        nullable=False
    )

    employee_id = db.Column(
        db.String(20),
        db.ForeignKey("employee.employee_id"),
        unique=True,
        nullable=True
    )

    def __repr__(self):
        return f"<User {self.email}: {self.role}>"


# ===============================
# 3. ATTENDANCE DATABASE MODEL
# ===============================

class Attendance(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    employee_id = db.Column(
        db.String(20),
        db.ForeignKey("employee.employee_id"),
        nullable=False
    )

    check_in = db.Column(db.DateTime, default=datetime.now)
    check_out = db.Column(db.DateTime, nullable=True)
    attendance_date = db.Column(db.Date, nullable=False)

    def __repr__(self):
        return f"<Attendance {self.employee_id}>"


# ===============================
# 4. LEAVE DATABASE MODEL
# ===============================

class Leave(db.Model):
    id = db.Column(db.Integer, primary_key=True)

    employee_id = db.Column(
        db.String(20),
        db.ForeignKey("employee.employee_id"),
        nullable=False
    )

    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)

    reason = db.Column(db.Text, nullable=False)

    status = db.Column(
        db.String(20),
        default="Pending",
        nullable=False
    )

    applied_on = db.Column(
        db.DateTime,
        default=datetime.now
    )

    def __repr__(self):
        return f"<Leave {self.employee_id}: {self.status}>"
