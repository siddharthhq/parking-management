from flask import Flask, request, jsonify, render_template, session
from flask_cors import CORS
import mysql.connector
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'parking123'  # needed for session (login state)
CORS(app)
def get_db():
    """Connect to the MySQL database and return the connection."""
    conn = mysql.connector.connect(
        host='localhost',
        user='root',
        password='Ritika@12345',       
        database='project'
    )
    return conn


# ============================================================
# PAGE ROUTES - These serve the HTML pages
# ============================================================

@app.route('/')
def home():
    return render_template('index.html')

@app.route('/dashboard')
def dashboard():
    return render_template('dashboard.html')

@app.route('/admin')
def admin_page():
    return render_template('admin.html')


@app.route('/api/login', methods=['POST'])
def login():
    """
    Login endpoint.
    For user: send { "phone": "...", "role": "user" }
    For admin: send { "email": "...", "password": "...", "role": "admin" }
    """
    data = request.get_json()
    role = data.get('role')
    conn = get_db()
    cursor = conn.cursor(dictionary=True)  # dictionary=True gives column names as keys

    if role == 'user':
        phone = data.get('phone')
        cursor.execute("SELECT * FROM users WHERE phone = %s", (phone,))
        user = cursor.fetchone()
        conn.close()
        if user:
            return jsonify({'success': True, 'user': user})
        else:
            return jsonify({'success': False, 'message': 'Phone number not found'})

    elif role == 'admin':
        email = data.get('email')
        password = data.get('password')
        cursor.execute("SELECT * FROM admin WHERE email = %s AND password = %s", (email, password))
        admin = cursor.fetchone()
        conn.close()
        if admin:
            return jsonify({'success': True, 'admin': admin})
        else:
            return jsonify({'success': False, 'message': 'Invalid email or password'})


@app.route('/api/register', methods=['POST'])
def register():
    """
    Register a new user.
    Send: { "name": "...", "phone": "...", "vehicle_no": "...", "email": "..." }
    """
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO users (name, phone, vehicle_no, email) VALUES (%s, %s, %s, %s)",
            (data['name'], data['phone'], data['vehicle_no'], data['email'])
        )
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Registered successfully! You can now login.'})
    except mysql.connector.Error as e:
        conn.close()
        return jsonify({'success': False, 'message': str(e)})


@app.route('/api/slots', methods=['GET'])
def get_slots():
    """Return all parking slots (available and occupied)."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM parking_slot ORDER BY level, slot_number")
    slots = cursor.fetchall()
    conn.close()
    return jsonify(slots)


# --- BOOK A SLOT (uses the stored procedure create_booking) ---
@app.route('/api/book', methods=['POST'])
def book_slot():
    """
    Book the next available parking slot using the stored procedure.
    Send: { "user_id": 1 }
    The procedure finds the first available slot automatically.
    """
    data = request.get_json()
    user_id = data.get('user_id')
    entry_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')

    conn = get_db()
    cursor = conn.cursor()
    try:
        # Call the stored procedure. @bid is a MySQL session variable for the OUT parameter.
        cursor.execute("CALL create_booking(%s, %s, @bid)", (user_id, entry_time))
        conn.commit()

        # Read the OUT parameter value (@bid) using a SELECT
        cursor.execute("SELECT @bid")
        row = cursor.fetchone()
        booking_id = row[0] if row else 0

        conn.close()

        if booking_id and booking_id > 0:
            return jsonify({'success': True, 'booking_id': booking_id, 'message': 'Slot booked successfully!'})
        else:
            return jsonify({'success': False, 'message': 'No parking slots available right now.'})

    except mysql.connector.Error as e:
        conn.close()
        return jsonify({'success': False, 'message': str(e)})


# --- GET BOOKINGS FOR A SPECIFIC USER ---
@app.route('/api/my_bookings', methods=['GET'])
def my_bookings():
    """
    Get all bookings for a user.
    Call with: /api/my_bookings?user_id=1
    """
    user_id = request.args.get('user_id')
    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    # JOIN booking with parking_slot to get slot info
    cursor.execute("""
        SELECT b.booking_id, b.entry_time, b.exit_time, b.amount, b.status,
               ps.slot_number, ps.location, ps.level
        FROM booking b
        JOIN parking_slot ps ON b.slot_id = ps.slot_id
        WHERE b.user_id = %s
        ORDER BY b.booking_id DESC
    """, (user_id,))

    bookings = cursor.fetchall()
    conn.close()

    # Convert datetime objects to strings so they can be sent as JSON
    for b in bookings:
        if b['entry_time']:
            b['entry_time'] = str(b['entry_time'])
        if b['exit_time']:
            b['exit_time'] = str(b['exit_time'])

    return jsonify(bookings)


# --- CHECKOUT: Complete a booking and calculate fee ---
@app.route('/api/checkout', methods=['POST'])
def checkout():
    """
    Checkout a booking:
    1. Get the entry_time from the database
    2. Use MySQL function calc_parking_fee() to calculate the amount
    3. Update the booking status to 'completed'
    4. The trigger 'after_checkout_update' will automatically insert a payment record
    5. Free up the parking slot

    Send: { "booking_id": 1, "payment_mode": "cash" }
    """
    data = request.get_json()
    booking_id = data.get('booking_id')
    payment_mode = data.get('payment_mode', 'cash')
    exit_time = datetime.now().strftime('%Y-%m-%d %H:%M:%S')
    rate_per_hour = 20.00  # Rs. 20 per hour (you can change this)

    conn = get_db()
    cursor = conn.cursor(dictionary=True)

    # Step 1: Get the entry_time and slot_id for this booking
    cursor.execute("SELECT entry_time, slot_id FROM booking WHERE booking_id = %s", (booking_id,))
    booking = cursor.fetchone()

    if not booking:
        conn.close()
        return jsonify({'success': False, 'message': 'Booking not found'})

    entry_time = booking['entry_time']
    slot_id = booking['slot_id']

    # Step 2: Calculate the parking fee using the MySQL function
    cursor.execute(
        "SELECT calc_parking_fee(%s, %s, %s) AS fee",
        (entry_time, exit_time, rate_per_hour)
    )
    result = cursor.fetchone()
    fee = float(result['fee'])

    # Step 3: Update the booking (trigger will auto-insert into payment table with mode='cash')
    cursor.execute("""
        UPDATE booking
        SET exit_time = %s, amount = %s, status = 'completed'
        WHERE booking_id = %s
    """, (exit_time, fee, booking_id))
    conn.commit()

    # Step 4: Update payment mode (the trigger inserts 'cash' by default, so update it here)
    cursor.execute(
        "UPDATE payment SET mode = %s WHERE booking_id = %s",
        (payment_mode, booking_id)
    )
    conn.commit()

    # Step 5: Free up the parking slot so others can use it
    cursor.execute(
        "UPDATE parking_slot SET status = 'available' WHERE slot_id = %s",
        (slot_id,)
    )
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'amount': fee, 'message': 'Checkout done! Fee: Rs. ' + str(fee)})


# ============================================================
# ADMIN API ROUTES
# ============================================================

# --- ALL BOOKINGS (admin view) ---
@app.route('/api/admin/bookings', methods=['GET'])
def admin_bookings():
    """Return all bookings with user and slot details."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT b.booking_id, u.name AS user_name, u.vehicle_no,
               ps.slot_number, ps.location,
               b.entry_time, b.exit_time, b.amount, b.status
        FROM booking b
        JOIN users u ON b.user_id = u.user_id
        JOIN parking_slot ps ON b.slot_id = ps.slot_id
        ORDER BY b.booking_id DESC
    """)
    bookings = cursor.fetchall()
    conn.close()

    for b in bookings:
        if b['entry_time']:
            b['entry_time'] = str(b['entry_time'])
        if b['exit_time']:
            b['exit_time'] = str(b['exit_time'])

    return jsonify(bookings)


# --- ALL USERS (admin view) ---
@app.route('/api/admin/users', methods=['GET'])
def admin_users():
    """Return all registered users."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("SELECT * FROM users")
    users = cursor.fetchall()
    conn.close()
    return jsonify(users)


# --- ALL PAYMENTS (admin view) ---
@app.route('/api/admin/payments', methods=['GET'])
def admin_payments():
    """Return all payment records."""
    conn = get_db()
    cursor = conn.cursor(dictionary=True)
    cursor.execute("""
        SELECT p.payment_id, p.booking_id, p.mode, p.amount, p.payment_time,
               u.name AS user_name
        FROM payment p
        JOIN booking b ON p.booking_id = b.booking_id
        JOIN users u ON b.user_id = u.user_id
        ORDER BY p.payment_id DESC
    """)
    payments = cursor.fetchall()
    conn.close()

    for p in payments:
        if p['payment_time']:
            p['payment_time'] = str(p['payment_time'])

    return jsonify(payments)


# --- ADD A NEW PARKING SLOT (admin only) ---
@app.route('/api/admin/add_slot', methods=['POST'])
def add_slot():
    """Add a new parking slot to the database."""
    data = request.get_json()
    conn = get_db()
    cursor = conn.cursor()
    try:
        cursor.execute(
            "INSERT INTO parking_slot (slot_number, location, level) VALUES (%s, %s, %s)",
            (data['slot_number'], data['location'], data['level'])
        )
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Slot added successfully!'})
    except mysql.connector.Error as e:
        conn.close()
        return jsonify({'success': False, 'message': str(e)})


# ============================================================
# Start the Flask development server
# ============================================================
if __name__ == '__main__':
    app.run(debug=True)  # debug=True shows error details in browser while developing
