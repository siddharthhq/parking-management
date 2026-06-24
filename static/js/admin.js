// ============================================================
// ADMIN DASHBOARD JAVASCRIPT
// Handles: viewing all slots, bookings, users, payments
//          and adding new parking slots
// ============================================================

// When page loads, check if admin is logged in
window.onload = function () {
    if (!localStorage.getItem('is_admin')) {
        window.location.href = '/';
        return;
    }
    loadSlots();  // auto-load slots on page open
};

// ===================== LOAD ALL SLOTS =====================
function loadSlots() {
    fetch('/api/slots')
    .then(response => response.json())
    .then(slots => {
        let grid = document.getElementById('admin-slots-grid');
        grid.innerHTML = '';

        slots.forEach(slot => {
            let card = document.createElement('div');
            card.className = 'slot-card ' + slot.status;
            card.innerHTML = `
                <div class="slot-number">${slot.slot_number.toUpperCase()}</div>
                <div class="slot-status">${slot.status}</div>
                <div class="slot-info">${slot.location} | Level ${slot.level}</div>
            `;
            grid.appendChild(card);
        });
    });
}

// ===================== ADD NEW SLOT =====================
function addSlot() {
    let slotNumber = document.getElementById('new-slot-number').value.trim();
    let location = document.getElementById('new-slot-location').value.trim();
    let level = document.getElementById('new-slot-level').value;
    let msgEl = document.getElementById('slot-message');

    if (!slotNumber || !location || !level) {
        msgEl.textContent = 'All fields are required';
        msgEl.className = 'message error';
        return;
    }

    fetch('/api/admin/add_slot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slot_number: slotNumber, location: location, level: parseInt(level) })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            msgEl.textContent = 'Slot added successfully!';
            msgEl.className = 'message success';
            loadSlots();  // refresh grid
        } else {
            msgEl.textContent = data.message;
            msgEl.className = 'message error';
        }
    });
}

// ===================== LOAD ALL BOOKINGS =====================
function loadBookings() {
    fetch('/api/admin/bookings')
    .then(response => response.json())
    .then(bookings => {
        let container = document.getElementById('admin-bookings');

        if (bookings.length === 0) {
            container.innerHTML = '<p>No bookings yet.</p>';
            return;
        }

        let html = `
            <table>
                <thead>
                    <tr>
                        <th>ID</th>
                        <th>User</th>
                        <th>Vehicle</th>
                        <th>Slot</th>
                        <th>Location</th>
                        <th>Entry</th>
                        <th>Exit</th>
                        <th>Amount</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
        `;

        bookings.forEach(b => {
            html += `
                <tr>
                    <td>${b.booking_id}</td>
                    <td>${b.user_name}</td>
                    <td>${b.vehicle_no}</td>
                    <td>${b.slot_number.toUpperCase()}</td>
                    <td>${b.location}</td>
                    <td>${b.entry_time}</td>
                    <td>${b.exit_time || '—'}</td>
                    <td>Rs. ${b.amount}</td>
                    <td><span class="badge ${b.status}">${b.status}</span></td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    });
}

// ===================== LOAD ALL USERS =====================
function loadUsers() {
    fetch('/api/admin/users')
    .then(response => response.json())
    .then(users => {
        let container = document.getElementById('admin-users');

        if (users.length === 0) {
            container.innerHTML = '<p>No users registered.</p>';
            return;
        }

        let html = `
            <table>
                <thead>
                    <tr>
                        <th>User ID</th>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Vehicle No.</th>
                        <th>Email</th>
                    </tr>
                </thead>
                <tbody>
        `;

        users.forEach(u => {
            html += `
                <tr>
                    <td>${u.user_id}</td>
                    <td>${u.name}</td>
                    <td>${u.phone}</td>
                    <td>${u.vehicle_no}</td>
                    <td>${u.email || '—'}</td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    });
}

// ===================== LOAD ALL PAYMENTS =====================
function loadPayments() {
    fetch('/api/admin/payments')
    .then(response => response.json())
    .then(payments => {
        let container = document.getElementById('admin-payments');

        if (payments.length === 0) {
            container.innerHTML = '<p>No payments yet.</p>';
            return;
        }

        let html = `
            <table>
                <thead>
                    <tr>
                        <th>Payment ID</th>
                        <th>Booking ID</th>
                        <th>User</th>
                        <th>Mode</th>
                        <th>Amount</th>
                        <th>Time</th>
                    </tr>
                </thead>
                <tbody>
        `;

        payments.forEach(p => {
            html += `
                <tr>
                    <td>${p.payment_id}</td>
                    <td>${p.booking_id}</td>
                    <td>${p.user_name}</td>
                    <td>${p.mode.toUpperCase()}</td>
                    <td>Rs. ${p.amount}</td>
                    <td>${p.payment_time}</td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    });
}

// ===================== LOGOUT =====================
function logout() {
    localStorage.clear();
    window.location.href = '/';
}
