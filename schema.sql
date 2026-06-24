
CREATE DATABASE IF NOT EXISTS project;
USE project;

-- Users table: stores registered vehicle owners
CREATE TABLE IF NOT EXISTS users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) NOT NULL UNIQUE,
    vehicle_no VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(100) UNIQUE
);

-- Parking slots table
CREATE TABLE IF NOT EXISTS parking_slot (
    slot_id INT AUTO_INCREMENT PRIMARY KEY,
    slot_number VARCHAR(20) NOT NULL UNIQUE,
    status ENUM('available', 'occupied') NOT NULL DEFAULT 'available',
    location VARCHAR(100),
    level INT
);

-- Booking table: links users to parking slots
CREATE TABLE IF NOT EXISTS booking (
    booking_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    slot_id INT NOT NULL,
    entry_time DATETIME NOT NULL,
    exit_time DATETIME DEFAULT NULL,
    amount DECIMAL(10,2) DEFAULT 0,
    status ENUM('active', 'completed') DEFAULT 'active',
    FOREIGN KEY (user_id) REFERENCES users(user_id),
    FOREIGN KEY (slot_id) REFERENCES parking_slot(slot_id)
);

-- Payment table: stores payment for each completed booking
CREATE TABLE IF NOT EXISTS payment (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    booking_id INT NOT NULL UNIQUE,
    mode ENUM('cash', 'card', 'upi') NOT NULL,
    amount DECIMAL(10,2) NOT NULL,
    payment_time DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (booking_id) REFERENCES booking(booking_id)
);

-- Admin table: admin login credentials
CREATE TABLE IF NOT EXISTS admin (
    admin_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(100),
    password VARCHAR(200) UNIQUE
);

INSERT IGNORE INTO parking_slot (slot_number, status, location, level) VALUES
    ('s1', 'available', 'north wing', 1),
    ('s2', 'available', 'north wing', 1),
    ('s3', 'available', 'south wing', 1),
    ('s4', 'available', 'basement', -1);

INSERT IGNORE INTO users (name, phone, vehicle_no, email) VALUES
    ('harisha', '999999999', 'hr18rb9999', 'harisha@example.com'),
    ('aman', '111111111', 'up11vm1111', 'aman@example.com'),
    ('ibrahem', '888888888', 'up05vs8888', 'ibrahem@example.com');

INSERT IGNORE INTO admin (name, email, password) VALUES
    ('sid', 'sid@gmail.com', '12345');



DELIMITER $$

CREATE PROCEDURE IF NOT EXISTS get_first_available_slot(OUT out_slot_id INT)
BEGIN
    SELECT slot_id INTO out_slot_id
    FROM parking_slot
    WHERE status = 'available'
    ORDER BY level, slot_number
    LIMIT 1;

    IF out_slot_id IS NULL THEN
        SET out_slot_id = 0;
    END IF;
END$$

CREATE PROCEDURE IF NOT EXISTS create_booking(
    IN p_user_id INT,
    IN p_entry_time DATETIME,
    OUT p_booking_id INT
)
BEGIN
    DECLARE v_slot_id INT DEFAULT 0;
    CALL get_first_available_slot(v_slot_id);

    IF v_slot_id = 0 THEN
        SET p_booking_id = 0;
    ELSE
        INSERT INTO booking (user_id, slot_id, entry_time)
        VALUES (p_user_id, v_slot_id, p_entry_time);
        SET p_booking_id = LAST_INSERT_ID();

        UPDATE parking_slot SET status = 'occupied'
        WHERE slot_id = v_slot_id;
    END IF;
END$$

CREATE FUNCTION IF NOT EXISTS calc_parking_fee(
    entry_time DATETIME,
    exit_time DATETIME,
    rate_per_hour DECIMAL(10,2)
)
RETURNS DECIMAL(10,2)
DETERMINISTIC
BEGIN
    DECLARE v_hours DECIMAL(10,2);
    DECLARE v_fee DECIMAL(10,2);

    SET v_hours = TIMESTAMPDIFF(MINUTE, entry_time, exit_time) / 60;
    IF v_hours < 1 THEN
        SET v_hours = 1;
    END IF;

    SET v_fee = CEIL(v_hours) * rate_per_hour;
    RETURN v_fee;
END$$

DELIMITER ;

DELIMITER $$

CREATE TRIGGER IF NOT EXISTS after_checkout_update
AFTER UPDATE ON booking
FOR EACH ROW
BEGIN
    IF NEW.status = 'completed' THEN
        INSERT INTO payment (booking_id, mode, amount)
        VALUES (NEW.booking_id, 'cash', NEW.amount);
    END IF;
END$$

CREATE TRIGGER IF NOT EXISTS booking_before_insert
BEFORE INSERT ON booking
FOR EACH ROW
BEGIN
    DECLARE v_status ENUM('available', 'occupied');
    SELECT status INTO v_status FROM parking_slot
    WHERE slot_id = NEW.slot_id FOR UPDATE;

    IF v_status <> 'available' THEN
        SIGNAL SQLSTATE '45000'
        SET MESSAGE_TEXT = 'slot is not available';
    END IF;
END$$


CREATE TRIGGER IF NOT EXISTS booking_after_insert
AFTER INSERT ON booking
FOR EACH ROW
BEGIN
    UPDATE parking_slot SET status = 'occupied'
    WHERE slot_id = NEW.slot_id;
END$$

DELIMITER ;
