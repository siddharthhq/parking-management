// ============================================================
// LOGIN PAGE JAVASCRIPT
// Handles: tab switching, user login, admin login, register
// ============================================================

// Switch between "User Login" and "Admin Login" tabs
function showTab(tab) {
    // Hide both tabs first
    document.getElementById('user-tab').style.display = 'none';
    document.getElementById('admin-tab').style.display = 'none';

    // Show the selected tab
    document.getElementById(tab + '-tab').style.display = 'block';

    // Update which tab button looks active
    let buttons = document.querySelectorAll('.tab-btn');
    buttons.forEach(btn => btn.classList.remove('active'));

    // The first button is user, second is admin
    if (tab === 'user') buttons[0].classList.add('active');
    else buttons[1].classList.add('active');
}

// Show or hide the register form
function toggleRegister() {
    let section = document.getElementById('register-section');
    if (section.style.display === 'none') {
        section.style.display = 'block';
    } else {
        section.style.display = 'none';
    }
}

// Show a message to the user (green for success, red for error)
function showMessage(text, type) {
    let msg = document.getElementById('message');
    msg.textContent = text;
    msg.className = 'message ' + type;  // adds 'success' or 'error' class
}

// ===================== USER LOGIN =====================
function userLogin() {
    let phone = document.getElementById('user-phone').value.trim();

    if (!phone) {
        showMessage('Please enter your phone number', 'error');
        return;
    }

    // Send a POST request to the Flask backend
    fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone: phone, role: 'user' })
    })
    .then(response => response.json())    // convert response to JSON
    .then(data => {
        if (data.success) {
            // Save user info in browser's localStorage so we can use it on other pages
            localStorage.setItem('user_id', data.user.user_id);
            localStorage.setItem('user_name', data.user.name);

            showMessage('Login successful! Redirecting...', 'success');

            // Go to dashboard after 1 second
            setTimeout(() => {
                window.location.href = '/dashboard';
            }, 1000);
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(err => {
        showMessage('Connection error. Is the server running?', 'error');
    });
}

// ===================== ADMIN LOGIN =====================
function adminLogin() {
    let email = document.getElementById('admin-email').value.trim();
    let password = document.getElementById('admin-password').value;

    if (!email || !password) {
        showMessage('Please fill in all fields', 'error');
        return;
    }

    fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: password, role: 'admin' })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            localStorage.setItem('is_admin', 'true');
            showMessage('Admin login successful! Redirecting...', 'success');
            setTimeout(() => {
                window.location.href = '/admin';
            }, 1000);
        } else {
            showMessage(data.message, 'error');
        }
    })
    .catch(err => {
        showMessage('Connection error.', 'error');
    });
}

// ===================== REGISTER NEW USER =====================
function registerUser() {
    let name = document.getElementById('reg-name').value.trim();
    let phone = document.getElementById('reg-phone').value.trim();
    let vehicle = document.getElementById('reg-vehicle').value.trim();
    let email = document.getElementById('reg-email').value.trim();

    if (!name || !phone || !vehicle) {
        showMessage('Name, phone, and vehicle number are required', 'error');
        return;
    }

    fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name, phone: phone, vehicle_no: vehicle, email: email })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            showMessage('Registration successful! You can now login.', 'success');
        } else {
            showMessage(data.message, 'error');
        }
    });
}
