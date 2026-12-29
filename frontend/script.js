
// =====================================
// 1. SIDEBAR NAVIGATION
// =====================================

const navButtons = document.querySelectorAll(".nav-button");
const sections = document.querySelectorAll(".content-section");

navButtons.forEach(function (button) {
    button.addEventListener("click", function () {
        navButtons.forEach(btn => btn.classList.remove("active"));
        sections.forEach(section => section.classList.remove("active"));

        button.classList.add("active");

        const sectionId = button.dataset.section;
        document.getElementById(sectionId).classList.add("active");

        if (sectionId === "attendance") {
            loadAttendance();
        }

        if (sectionId === "leaves") {
            loadLeaves();
        }

        if (sectionId === "employees") {
            loadEmployees();
        }

        if (sectionId === "dashboard") {
            loadDashboard();
        }
    });
});


// =====================================
// 2. EMPLOYEE SEARCH
// =====================================

let allEmployees = [];

const employeeSearch = document.getElementById("employeeSearch");

employeeSearch.addEventListener("input", function () {
    const searchValue = employeeSearch.value.toLowerCase().trim();

    const filteredEmployees = allEmployees.filter(function (employee) {
        return (
            employee.employee_id.toLowerCase().includes(searchValue) ||
            employee.name.toLowerCase().includes(searchValue) ||
            employee.department.toLowerCase().includes(searchValue)
        );
    });

    displayEmployees(filteredEmployees);
});


// =====================================
// 3. EMPLOYEE REGISTRATION
// =====================================

const employeeForm = document.getElementById("employeeForm");

employeeForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const employeeData = {
        employee_id: document.getElementById("employee_id").value.trim(),
        name: document.getElementById("name").value.trim(),
        email: document.getElementById("email").value.trim(),
        department: document.getElementById("department").value.trim(),
        designation: document.getElementById("designation").value.trim()
    };

    try {
        const response = await fetch("/employees", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(employeeData)
        });

        const result = await response.json();

        document.getElementById("message").textContent =
            result.message || result.error;

        if (response.ok) {
            employeeForm.reset();
            await loadEmployees();
        }

    } catch (error) {
        document.getElementById("message").textContent =
            "Unable to register employee.";
    }
});


// =====================================
// 4. DISPLAY EMPLOYEES
// =====================================

function displayEmployees(employees) {
    const tableBody = document.getElementById("employeeTableBody");

    tableBody.innerHTML = "";

    if (employees.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");

        cell.colSpan = 6;
        cell.textContent = "No employees found.";

        row.appendChild(cell);
        tableBody.appendChild(row);
        return;
    }

    employees.forEach(function (employee) {
        const row = document.createElement("tr");

        [
            employee.employee_id,
            employee.name,
            employee.email,
            employee.department,
            employee.designation
        ].forEach(function (value) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.appendChild(cell);
        });

        // Action column
        const actionCell = document.createElement("td");

        // Edit button
        const editButton = document.createElement("button");
        editButton.textContent = "Edit";

        editButton.addEventListener("click", function () {
            editEmployee(employee);
        });

        // Delete button
        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";

        deleteButton.addEventListener("click", function () {
            deleteEmployee(employee.employee_id);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);

        row.appendChild(actionCell);
        tableBody.appendChild(row);
    });
}


// =====================================
// 5. LOAD EMPLOYEES
// =====================================

async function loadEmployees() {
    try {
        const response = await fetch("/employees");
        const employees = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load employees");
        }

        allEmployees = employees;

        document.getElementById("totalEmployees").textContent =
            employees.length;

        const searchValue = employeeSearch.value.toLowerCase().trim();

        const filteredEmployees = allEmployees.filter(function (employee) {
            return (
                employee.employee_id.toLowerCase().includes(searchValue) ||
                employee.name.toLowerCase().includes(searchValue) ||
                employee.department.toLowerCase().includes(searchValue)
            );
        });

        displayEmployees(filteredEmployees);

    } catch (error) {
        console.error("Unable to load employees:", error);
    }
}


// =====================================
// 6. EDIT EMPLOYEE
// =====================================

async function editEmployee(employee) {

    const newName = prompt("Enter Employee Name:", employee.name);

    if (newName === null) return;

    const newEmail = prompt("Enter Email:", employee.email);

    if (newEmail === null) return;

    const newDepartment = prompt(
        "Enter Department:",
        employee.department
    );

    if (newDepartment === null) return;

    const newDesignation = prompt(
        "Enter Designation:",
        employee.designation
    );

    if (newDesignation === null) return;

    if (
        !newName.trim() ||
        !newEmail.trim() ||
        !newDepartment.trim() ||
        !newDesignation.trim()
    ) {
        alert("All employee fields are required.");
        return;
    }

    const updatedData = {
        name: newName.trim(),
        email: newEmail.trim(),
        department: newDepartment.trim(),
        designation: newDesignation.trim()
    };

    try {
        const response = await fetch(
            `/employees/${encodeURIComponent(employee.employee_id)}`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(updatedData)
            }
        );

        const result = await response.json();

        alert(result.message || result.error);

        if (response.ok) {
            await loadEmployees();
        }

    } catch (error) {
        alert("Unable to update employee.");
        console.error(error);
    }
}


// =====================================
// 7. DELETE EMPLOYEE
// =====================================

async function deleteEmployee(employeeId) {

    const confirmation = confirm(
        "Are you sure you want to delete employee " + employeeId + "?"
    );

    if (!confirmation) return;

    try {
        const response = await fetch(
            `/employees/${encodeURIComponent(employeeId)}`,
            {
                method: "DELETE"
            }
        );

        const result = await response.json();

        alert(result.message || result.error);

        if (response.ok) {
            await loadEmployees();
            await loadDashboard();
        }

    } catch (error) {
        alert("Unable to delete employee.");
        console.error(error);
    }
}


// =====================================
// 8. ATTENDANCE CHECK-IN
// =====================================

document.getElementById("checkInButton").addEventListener("click", function () {
    markAttendance("/attendance/checkin");
});


// =====================================
// 9. ATTENDANCE CHECK-OUT
// =====================================

document.getElementById("checkOutButton").addEventListener("click", function () {
    markAttendance("/attendance/checkout");
});


// =====================================
// 10. MARK ATTENDANCE
// =====================================

async function markAttendance(url) {

    const employeeId = document.getElementById(
        "attendanceEmployeeId"
    ).value.trim();

    const message = document.getElementById("attendanceMessage");

    if (!employeeId) {
        message.textContent = "Please enter Employee ID.";
        return;
    }

    try {
        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                employee_id: employeeId
            })
        });

        const result = await response.json();

        message.textContent = result.message || result.error;

        if (response.ok) {
            await loadAttendance();
        }

    } catch (error) {
        message.textContent = "Unable to process attendance.";
    }
}


// =====================================
// 11. LOAD ATTENDANCE HISTORY
// =====================================

async function loadAttendance() {

    try {
        const response = await fetch("/attendance");
        const records = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load attendance");
        }

        const tableBody = document.getElementById("attendanceTableBody");

        tableBody.innerHTML = "";

        records.forEach(function (record) {

            const row = document.createElement("tr");

            [
                record.employee_id,
                record.employee_name,
                record.attendance_date,
                record.check_in || "-",
                record.check_out || "-",
                record.status
            ].forEach(function (value) {

                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);

            });

            tableBody.appendChild(row);
        });

        const today = new Date().toLocaleDateString("en-CA");

        const presentCount = records.filter(function (record) {
            return record.attendance_date === today;
        }).length;

        document.getElementById("presentEmployees").textContent =
            presentCount;

    } catch (error) {
        console.error("Unable to load attendance:", error);
    }
}


// =====================================
// 12. SUBMIT LEAVE REQUEST
// =====================================

const leaveForm = document.getElementById("leaveForm");

leaveForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const leaveData = {
        employee_id: document.getElementById("leaveEmployeeId").value.trim(),
        start_date: document.getElementById("startDate").value,
        end_date: document.getElementById("endDate").value,
        reason: document.getElementById("leaveReason").value.trim()
    };

    const message = document.getElementById("leaveMessage");

    if (leaveData.end_date < leaveData.start_date) {
        message.textContent = "End date cannot be before start date.";
        return;
    }

    try {
        const response = await fetch("/leaves", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(leaveData)
        });

        const result = await response.json();

        message.textContent = result.message || result.error;

        if (response.ok) {
            leaveForm.reset();
            await loadLeaves();
        }

    } catch (error) {
        message.textContent = "Unable to submit leave request.";
    }
});


// =====================================
// 13. LOAD LEAVE REQUESTS
// =====================================

async function loadLeaves() {

    try {
        const response = await fetch("/leaves");
        const leaves = await response.json();

        if (!response.ok) {
            throw new Error("Unable to load leave requests");
        }

        const tableBody = document.getElementById("leaveTableBody");

        tableBody.innerHTML = "";

        leaves.forEach(function (leave) {

            const row = document.createElement("tr");

            const values = [
                leave.id,
                leave.employee_id,
                leave.employee_name,
                leave.start_date,
                leave.end_date,
                leave.reason,
                leave.status
            ];

            values.forEach(function (value) {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actionCell = document.createElement("td");

            if (leave.status === "Pending") {

                const approveButton = document.createElement("button");
                approveButton.textContent = "Approve";

                approveButton.addEventListener("click", function () {
                    updateLeave(leave.id, "Approved");
                });

                const rejectButton = document.createElement("button");
                rejectButton.textContent = "Reject";

                rejectButton.addEventListener("click", function () {
                    updateLeave(leave.id, "Rejected");
                });

                actionCell.appendChild(approveButton);
                actionCell.appendChild(rejectButton);

            } else {
                actionCell.textContent = "Processed";
            }

            row.appendChild(actionCell);
            tableBody.appendChild(row);
        });

        const pendingCount = leaves.filter(function (leave) {
            return leave.status === "Pending";
        }).length;

        const approvedCount = leaves.filter(function (leave) {
            return leave.status === "Approved";
        }).length;

        document.getElementById("pendingLeaves").textContent =
            pendingCount;

        document.getElementById("approvedLeaves").textContent =
            approvedCount;

    } catch (error) {
        console.error("Unable to load leave requests:", error);
    }
}


// =====================================
// 14. APPROVE OR REJECT LEAVE
// =====================================

async function updateLeave(leaveId, status) {

    try {
        const response = await fetch(`/leaves/${leaveId}`, {
            method: "PUT",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                status: status
            })
        });

        const result = await response.json();

        document.getElementById("leaveMessage").textContent =
            result.message || result.error;

        if (response.ok) {
            await loadLeaves();
        }

    } catch (error) {
        document.getElementById("leaveMessage").textContent =
            "Unable to update leave request.";
    }
}


// =====================================
// 15. LOAD DASHBOARD
// =====================================

async function loadDashboard() {

    await Promise.all([
        loadEmployees(),
        loadAttendance(),
        loadLeaves()
    ]);
}


// =====================================
// 16. INITIAL PAGE LOAD
// =====================================

loadDashboard();
