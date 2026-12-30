
// ==========================================
// 1. GLOBAL VARIABLES
// ==========================================

let currentUser = null;
let employees = [];
let attendanceRecords = [];
let leaveRecords = [];


// ==========================================
// 2. API HELPER
// ==========================================

async function apiRequest(url, method = "GET", data = null) {

    const options = {
        method: method,
        credentials: "same-origin",
        headers: {}
    };

    if (data !== null) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(data);
    }

    const response = await fetch(url, options);

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(result.error || "Something went wrong");
    }

    return result;
}


// ==========================================
// 3. LOGIN
// ==========================================

document.getElementById("loginForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    const message = document.getElementById("loginMessage");

    message.textContent = "Logging in...";

    try {

        await apiRequest("/login", "POST", {
            email: email,
            password: password
        });

        await loadCurrentUser();

    } catch (error) {

        message.textContent = error.message;

    }

});


// ==========================================
// 4. LOAD CURRENT USER
// ==========================================

async function loadCurrentUser() {

    currentUser = await apiRequest("/auth/me");

    document.getElementById("loginScreen").hidden = true;
    document.getElementById("appScreen").hidden = false;

    document.getElementById("loggedInEmail").textContent =
        currentUser.email;

    document.getElementById("sidebarRole").textContent =
        currentUser.role.toUpperCase();

    document.getElementById("welcomeHeading").textContent =
        "Welcome, " + currentUser.email;

    configureDashboard();

}


// ==========================================
// 5. CONFIGURE DASHBOARD BY ROLE
// ==========================================

function configureDashboard() {

    const hrDashboard = document.getElementById("hrDashboard");
    const employeeDashboard = document.getElementById("employeeDashboard");

    const hrElements = document.querySelectorAll(".hr-only");

    if (currentUser.role === "hr") {

        hrDashboard.hidden = false;
        employeeDashboard.hidden = true;

        hrElements.forEach(element => {
            element.hidden = false;
        });

        loadEmployees();
        loadAttendance();
        loadLeaves();

    } else if (currentUser.role === "employee") {

        hrDashboard.hidden = true;
        employeeDashboard.hidden = false;

        hrElements.forEach(element => {
            element.hidden = true;
        });

        document.getElementById("attendanceEmployeeId").hidden = true;
        document.getElementById("leaveEmployeeId").hidden = true;

        loadMyProfile();
        loadAttendance();
        loadLeaves();

    }

    loadDashboard();

}


// ==========================================
// 6. SIDEBAR NAVIGATION
// ==========================================

document.querySelectorAll(".nav-button").forEach(button => {

    button.addEventListener("click", function() {

        if (
            currentUser.role === "employee" &&
            this.dataset.section === "employees"
        ) {
            return;
        }

        document.querySelectorAll(".nav-button").forEach(btn => {
            btn.classList.remove("active");
        });

        this.classList.add("active");

        document.querySelectorAll(".content-section").forEach(section => {
            section.classList.remove("active");
        });

        const selectedSection = document.getElementById(
            this.dataset.section
        );

        selectedSection.classList.add("active");

    });

});


// ==========================================
// 7. LOGOUT
// ==========================================

document.getElementById("logoutButton").addEventListener("click", async function() {

    try {

        await apiRequest("/logout", "POST");

    } catch (error) {

        console.error(error);

    }

    currentUser = null;

    document.getElementById("appScreen").hidden = true;
    document.getElementById("loginScreen").hidden = false;

    document.getElementById("loginForm").reset();

    document.getElementById("loginMessage").textContent = "";

});


// ==========================================
// 8. EMPLOYEE PROFILE
// EMPLOYEE ONLY
// ==========================================

async function loadMyProfile() {

    try {

        const employee = await apiRequest("/employee/me");

        document.getElementById("myEmployeeId").textContent =
            employee.employee_id;

        document.getElementById("myDepartment").textContent =
            employee.department;

        document.getElementById("myDesignation").textContent =
            employee.designation;

        document.getElementById("myProfile").innerHTML = `
            <p><strong>Name:</strong> ${escapeHTML(employee.name)}</p>
            <p><strong>Email:</strong> ${escapeHTML(employee.email)}</p>
            <p><strong>Employee ID:</strong> ${escapeHTML(employee.employee_id)}</p>
            <p><strong>Department:</strong> ${escapeHTML(employee.department)}</p>
            <p><strong>Designation:</strong> ${escapeHTML(employee.designation)}</p>
        `;

    } catch (error) {

        document.getElementById("myProfile").textContent =
            error.message;

    }

}


// ==========================================
// 9. REGISTER EMPLOYEE
// HR ONLY
// ==========================================

document.getElementById("employeeForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    const employee = {

        employee_id: document.getElementById("employee_id").value.trim(),

        name: document.getElementById("name").value.trim(),

        email: document.getElementById("email").value.trim(),

        department: document.getElementById("department").value.trim(),

        designation: document.getElementById("designation").value.trim()

    };

    try {

        const result = await apiRequest(
            "/employees",
            "POST",
            employee
        );

        document.getElementById("message").textContent =
            result.message;

        this.reset();

        loadEmployees();
        loadDashboard();

    } catch (error) {

        document.getElementById("message").textContent =
            error.message;

    }

});


// ==========================================
// 10. LOAD EMPLOYEES
// HR ONLY
// ==========================================

async function loadEmployees() {

    if (currentUser.role !== "hr") return;

    try {

        employees = await apiRequest("/employees");

        displayEmployees(employees);

    } catch (error) {

        console.error(error);

    }

}


// ==========================================
// 11. DISPLAY EMPLOYEES
// ==========================================

function displayEmployees(data) {

    const table = document.getElementById("employeeTableBody");

    table.innerHTML = "";

    data.forEach(employee => {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(employee.employee_id)}</td>
            <td>${escapeHTML(employee.name)}</td>
            <td>${escapeHTML(employee.email)}</td>
            <td>${escapeHTML(employee.department)}</td>
            <td>${escapeHTML(employee.designation)}</td>
            <td>
                <button onclick="editEmployee('${escapeJS(employee.employee_id)}')">
                    Edit
                </button>
                <button onclick="deleteEmployee('${escapeJS(employee.employee_id)}')">
                    Delete
                </button>
                <button onclick="createEmployeeAccount('${escapeJS(employee.employee_id)}')">
                    Create Login
                </button>
            </td>
        `;

        table.appendChild(row);

    });

}


// ==========================================
// 12. SEARCH EMPLOYEES
// ==========================================

document.getElementById("employeeSearch").addEventListener("input", function() {

    const searchValue = this.value.toLowerCase();

    const filteredEmployees = employees.filter(employee => {

        return (
            employee.name.toLowerCase().includes(searchValue) ||
            employee.employee_id.toLowerCase().includes(searchValue) ||
            employee.department.toLowerCase().includes(searchValue)
        );

    });

    displayEmployees(filteredEmployees);

});


// ==========================================
// 13. EDIT EMPLOYEE
// ==========================================

async function editEmployee(employeeId) {

    if (currentUser.role !== "hr") return;

    const employee = employees.find(
        item => item.employee_id === employeeId
    );

    if (!employee) return;

    const name = prompt("Employee Name:", employee.name);

    if (name === null) return;

    const email = prompt("Employee Email:", employee.email);

    if (email === null) return;

    const department = prompt(
        "Department:",
        employee.department
    );

    if (department === null) return;

    const designation = prompt(
        "Designation:",
        employee.designation
    );

    if (designation === null) return;

    try {

        await apiRequest(
            "/employees/" + encodeURIComponent(employeeId),
            "PUT",
            {
                name,
                email,
                department,
                designation
            }
        );

        alert("Employee updated successfully");

        loadEmployees();

    } catch (error) {

        alert(error.message);

    }

}


// ==========================================
// 14. DELETE EMPLOYEE
// ==========================================

async function deleteEmployee(employeeId) {

    if (currentUser.role !== "hr") return;

    const confirmation = confirm(
        "Are you sure you want to delete this employee?"
    );

    if (!confirmation) return;

    try {

        await apiRequest(
            "/employees/" + encodeURIComponent(employeeId),
            "DELETE"
        );

        alert("Employee deleted successfully");

        loadEmployees();

    } catch (error) {

        alert(error.message);

    }

}


// ==========================================
// 15. CREATE EMPLOYEE LOGIN ACCOUNT
// ==========================================

async function createEmployeeAccount(employeeId) {

    if (currentUser.role !== "hr") return;

    const employee = employees.find(
        item => item.employee_id === employeeId
    );

    if (!employee) return;

    try {

        const result = await apiRequest(
            "/users/create-employee",
            "POST",
            {
                employee_id: employee.employee_id,
                email: employee.email
            }
        );

        alert(
            "Employee login created.\n\n" +
            "Email: " + result.email +
            "\nTemporary password: " + result.temporary_password +
            "\n\nShare this password securely with the employee."
        );

    } catch (error) {

        alert(error.message);

    }

}


// ==========================================
// 16. CHECK-IN
// ==========================================

document.getElementById("checkInButton").addEventListener("click", async function() {

    const data = {};

    if (currentUser.role === "hr") {

        data.employee_id = document.getElementById(
            "attendanceEmployeeId"
        ).value.trim();

    }

    try {

        const result = await apiRequest(
            "/attendance/checkin",
            "POST",
            data
        );

        document.getElementById("attendanceMessage").textContent =
            result.message;

        loadAttendance();
        loadDashboard();

    } catch (error) {

        document.getElementById("attendanceMessage").textContent =
            error.message;

    }

});


// ==========================================
// 17. CHECK-OUT
// ==========================================

document.getElementById("checkOutButton").addEventListener("click", async function() {

    const data = {};

    if (currentUser.role === "hr") {

        data.employee_id = document.getElementById(
            "attendanceEmployeeId"
        ).value.trim();

    }

    try {

        const result = await apiRequest(
            "/attendance/checkout",
            "POST",
            data
        );

        document.getElementById("attendanceMessage").textContent =
            result.message;

        loadAttendance();
        loadDashboard();

    } catch (error) {

        document.getElementById("attendanceMessage").textContent =
            error.message;

    }

});


// ==========================================
// 18. LOAD ATTENDANCE
// ==========================================

async function loadAttendance() {

    try {

        attendanceRecords = await apiRequest("/attendance");

        displayAttendance(attendanceRecords);

    } catch (error) {

        console.error(error);

    }

}


// ==========================================
// 19. DISPLAY ATTENDANCE
// ==========================================

function displayAttendance(records) {

    const table = document.getElementById("attendanceTableBody");

    table.innerHTML = "";

    records.forEach(record => {

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(record.employee_id)}</td>
            <td>${escapeHTML(record.employee_name)}</td>
            <td>${escapeHTML(record.attendance_date)}</td>
            <td>${escapeHTML(record.check_in)}</td>
            <td>${escapeHTML(record.check_out)}</td>
            <td>${escapeHTML(record.status)}</td>
        `;

        table.appendChild(row);

    });

}


// ==========================================
// 20. APPLY FOR LEAVE
// ==========================================

document.getElementById("leaveForm").addEventListener("submit", async function(event) {

    event.preventDefault();

    const data = {

        start_date: document.getElementById("startDate").value,

        end_date: document.getElementById("endDate").value,

        reason: document.getElementById("leaveReason").value.trim()

    };

    if (currentUser.role === "hr") {

        data.employee_id = document.getElementById(
            "leaveEmployeeId"
        ).value.trim();

    }

    try {

        const result = await apiRequest(
            "/leaves",
            "POST",
            data
        );

        document.getElementById("leaveMessage").textContent =
            result.message;

        this.reset();

        loadLeaves();
        loadDashboard();

    } catch (error) {

        document.getElementById("leaveMessage").textContent =
            error.message;

    }

});


// ==========================================
// 21. LOAD LEAVES
// ==========================================

async function loadLeaves() {

    try {

        leaveRecords = await apiRequest("/leaves");

        displayLeaves(leaveRecords);

        if (currentUser.role === "employee") {

            document.getElementById("myLeaveCount").textContent =
                leaveRecords.length;

        }

    } catch (error) {

        console.error(error);

    }

}


// ==========================================
// 22. DISPLAY LEAVES
// ==========================================

function displayLeaves(records) {

    const table = document.getElementById("leaveTableBody");

    table.innerHTML = "";

    records.forEach(leave => {

        const row = document.createElement("tr");

        let actionButtons = "";

        if (currentUser.role === "hr" && leave.status === "Pending") {

            actionButtons = `
                <button onclick="updateLeave(${leave.id}, 'Approved')">
                    Approve
                </button>

                <button onclick="updateLeave(${leave.id}, 'Rejected')">
                    Reject
                </button>
            `;

        }

        row.innerHTML = `
            <td>${leave.id}</td>
            <td>${escapeHTML(leave.employee_id)}</td>
            <td>${escapeHTML(leave.employee_name)}</td>
            <td>${escapeHTML(leave.start_date)}</td>
            <td>${escapeHTML(leave.end_date)}</td>
            <td>${escapeHTML(leave.reason)}</td>
            <td>${escapeHTML(leave.status)}</td>
            <td>${actionButtons}</td>
        `;

        table.appendChild(row);

    });

}


// ==========================================
// 23. APPROVE OR REJECT LEAVE
// HR ONLY
// ==========================================

async function updateLeave(leaveId, status) {

    if (currentUser.role !== "hr") return;

    try {

        const result = await apiRequest(
            "/leaves/" + leaveId,
            "PUT",
            {
                status: status
            }
        );

        alert(result.message);

        loadLeaves();
        loadDashboard();

    } catch (error) {

        alert(error.message);

    }

}


// ==========================================
// 24. DASHBOARD METRICS
// ==========================================

async function loadDashboard() {

    if (currentUser.role === "hr") {

        try {

            const employeeData = await apiRequest("/employees");
            const attendanceData = await apiRequest("/attendance");
            const leaveData = await apiRequest("/leaves");

            const today = new Date().toISOString().slice(0, 10);

            const presentToday = attendanceData.filter(record => {
                return record.attendance_date === today;
            });

            const pending = leaveData.filter(leave => {
                return leave.status === "Pending";
            });

            const approved = leaveData.filter(leave => {
                return leave.status === "Approved";
            });

            document.getElementById("totalEmployees").textContent =
                employeeData.length;

            document.getElementById("presentEmployees").textContent =
                presentToday.length;

            document.getElementById("pendingLeaves").textContent =
                pending.length;

            document.getElementById("approvedLeaves").textContent =
                approved.length;

        } catch (error) {

            console.error(error);

        }

    }

}


// ==========================================
// 25. SAFE HTML HELPERS
// ==========================================

function escapeHTML(value) {

    return String(value ?? "").replace(/[&<>"']/g, character => {

        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        };

        return entities[character];

    });

}


function escapeJS(value) {

    return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");

}


// ==========================================
// 26. CHECK EXISTING LOGIN SESSION
// ==========================================

async function checkExistingSession() {

    try {

        await loadCurrentUser();

    } catch (error) {

        document.getElementById("appScreen").hidden = true;
        document.getElementById("loginScreen").hidden = false;

    }

}


// ==========================================
// 27. APPLICATION START
// ==========================================

checkExistingSession();
