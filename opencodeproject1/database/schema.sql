CREATE DATABASE IF NOT EXISTS voice_agent_agency;
USE voice_agent_agency;

-- Clients / leads from contact form
CREATE TABLE contacts (
  id INT AUTO_INCREMENT PRIMARY KEY,
  gym_name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  message TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Active subscriptions
CREATE TABLE subscriptions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  contact_id INT NOT NULL,
  gym_name VARCHAR(255) NOT NULL,
  contact_name VARCHAR(255) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(50),
  setup_fee DECIMAL(10,2) NOT NULL DEFAULT 1100.00,
  monthly_fee DECIMAL(10,2) NOT NULL DEFAULT 800.00,
  status ENUM('pending', 'active', 'paused', 'cancelled') DEFAULT 'pending',
  setup_paid TINYINT(1) DEFAULT 0,
  last_invoice_at DATE NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (contact_id) REFERENCES contacts(id) ON DELETE CASCADE
);

-- Payment records
CREATE TABLE payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subscription_id INT NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  payment_type ENUM('setup', 'monthly') NOT NULL,
  method ENUM('bank_transfer', 'crypto') NOT NULL,
  status ENUM('pending', 'completed', 'failed') DEFAULT 'pending',
  transaction_ref VARCHAR(255),
  notes TEXT,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subscription_id) REFERENCES subscriptions(id) ON DELETE CASCADE
);

-- Admin users
CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(255) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert default admin (change password after first login)
INSERT INTO admins (email, password) VALUES (
  'admin@youragency.com',
  '$2a$10$placeholder'  -- will be updated by server on first run
);
