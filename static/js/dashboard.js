// ============================================================
// USER DASHBOARD JAVASCRIPT
// Handles: showing slots, booking, viewing bookings, checkout
// ============================================================

// Get the user_id stored during login
let userId = localStorage.getItem('user_id');
let userName = localStorage.getItem('user_name');

// When the page loads, set the welcome message and load slots
window.onload = function () {
    // If not logged in, redirect to login
    if (!userId) {
        window.location.href = '/';
        return;
    }

    document.getElementById('welcome-msg').textContent = 'Welcome, ' + userName + '!';
    loadSlots();  // automatically load slots on page open
};

// ===================== LOAD SLOTS =====================
function loadSlots() {
    // GET request to get all parking slots
    fetch('/api/slots')
    .then(response => response.json())
    .then(slots => {
        let grid = document.getElementById('slots-grid');
        grid.innerHTML = '';  // clear existing content

        // For each slot, create a card and add it to the grid
        slots.forEach(slot => {
            let card = document.createElement('div');
            card.className = 'slot-card ' + slot.status;  // adds 'available' or 'occupied' class

            card.innerHTML = `
                <div class="slot-number">${slot.slot_number.toUpperCase()}</div>
                <div class="slot-status">${slot.status}</div>
                <div class="slot-info">${slot.location} | Level ${slot.level}</div>
            `;

            grid.appendChild(card);
        });
    })
    .catch(err => {
        document.getElementById('slots-grid').innerHTML = '<p style="color:red;">Error loading slots</p>';
    });
}

// ===================== BOOK A SLOT =====================
function bookSlot() {
    let msgEl = document.getElementById('book-message');

    // POST request to book the next available slot
    fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ user_id: userId })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            msgEl.textContent = 'Booked! Booking ID: ' + data.booking_id;
            msgEl.className = 'message success';
            loadSlots();  // refresh the slot display
        } else {
            msgEl.textContent = data.message;
            msgEl.className = 'message error';
        }
    })
    .catch(err => {
        msgEl.textContent = 'Error connecting to server';
        msgEl.className = 'message error';
    });
}

// ===================== LOAD MY BOOKINGS =====================
function loadMyBookings() {
    // GET request with user_id as a query parameter
    fetch('/api/my_bookings?user_id=' + userId)
    .then(response => response.json())
    .then(bookings => {
        let container = document.getElementById('bookings-list');

        if (bookings.length === 0) {
            container.innerHTML = '<p>No bookings found.</p>';
            return;
        }

        // Build an HTML table
        let html = `
            <table>
                <thead>
                    <tr>
                        <th>Booking ID</th>
                        <th>Slot</th>
                        <th>Location</th>
                        <th>Entry Time</th>
                        <th>Exit Time</th>
                        <th>Amount (Rs.)</th>
                        <th>Status</th>
                    </tr>
                </thead>
                <tbody>
        `;

        bookings.forEach(b => {
            html += `
                <tr>
                    <td>${b.booking_id}</td>
                    <td>${b.slot_number.toUpperCase()}</td>
                    <td>${b.location}</td>
                    <td>${b.entry_time}</td>
                    <td>${b.exit_time || '—'}</td>
                    <td>${b.amount}</td>
                    <td><span class="badge ${b.status}">${b.status}</span></td>
                </tr>
            `;
        });

        html += '</tbody></table>';
        container.innerHTML = html;
    });
}

// ===================== CHECKOUT =====================
function checkout() {
    let bookingId = document.getElementById('checkout-booking-id').value;
    let paymentMode = document.getElementById('payment-mode').value;
    let msgEl = document.getElementById('checkout-message');

    if (!bookingId) {
        msgEl.textContent = 'Please enter a Booking ID';
        msgEl.className = 'message error';
        return;
    }

    fetch('/api/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ booking_id: bookingId, payment_mode: paymentMode })
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            msgEl.textContent = data.message;
            msgEl.className = 'message success';
            loadSlots();          // refresh slots (slot now becomes available)
            loadMyBookings();     // refresh bookings
        } else {
            msgEl.textContent = data.message;
            msgEl.className = 'message error';
        }
    });
}

// ===================== LOGOUT =====================
function logout() {
    localStorage.clear();
    window.location.href = '/';
}
