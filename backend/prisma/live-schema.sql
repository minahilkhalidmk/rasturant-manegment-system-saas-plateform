-- Top Wok live MySQL patch
-- phpMyAdmin: open the site database, then SQL tab, paste this, click Go.
-- Ignore "Duplicate column" / "already exists" errors and keep going.
-- Do NOT run prisma db seed. This does not delete menu or orders.

CREATE TABLE IF NOT EXISTS Branch (
  id VARCHAR(191) NOT NULL,
  name VARCHAR(191) NOT NULL,
  slug VARCHAR(191) NOT NULL,
  address TEXT NOT NULL,
  phone VARCHAR(191) NOT NULL,
  city VARCHAR(191) NOT NULL,
  hours VARCHAR(191) NOT NULL DEFAULT 'Daily 4:00 PM - 10:00 PM',
  isActive BOOLEAN NOT NULL DEFAULT true,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY Branch_slug_key (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS Rider (
  id VARCHAR(191) NOT NULL,
  branchId VARCHAR(191) NOT NULL,
  fullName VARCHAR(191) NOT NULL,
  phone VARCHAR(191) NOT NULL,
  vehicleType VARCHAR(191) NOT NULL DEFAULT 'SCOOTER',
  status VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
  notes TEXT NULL,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS Coupon (
  id VARCHAR(191) NOT NULL,
  code VARCHAR(191) NOT NULL,
  discountPercent DOUBLE NOT NULL,
  isActive BOOLEAN NOT NULL DEFAULT true,
  minOrderAmount DOUBLE NULL DEFAULT 0,
  createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY Coupon_code_key (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE User MODIFY COLUMN role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER';
ALTER TABLE `Order` MODIFY COLUMN paymentMethod VARCHAR(32) NOT NULL DEFAULT 'CASH_ON_DELIVERY';
ALTER TABLE `Order` MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'RECEIVED';

ALTER TABLE User ADD COLUMN branchId VARCHAR(191) NULL;
ALTER TABLE User ADD COLUMN savedAddresses LONGTEXT NULL;
ALTER TABLE User ADD COLUMN savedCards LONGTEXT NULL;
ALTER TABLE `Order` ADD COLUMN branchId VARCHAR(191) NULL;
ALTER TABLE `Order` ADD COLUMN riderId VARCHAR(191) NULL;
ALTER TABLE `Order` ADD COLUMN riderName VARCHAR(191) NULL;
ALTER TABLE `Order` ADD COLUMN revolutOrderId VARCHAR(191) NULL;
ALTER TABLE Employee ADD COLUMN branchId VARCHAR(191) NULL;
ALTER TABLE Ingredient ADD COLUMN branchId VARCHAR(191) NULL;
ALTER TABLE Product ADD COLUMN optionGroups TEXT NULL;
ALTER TABLE Product ADD COLUMN recipeIngredients TEXT NULL;
ALTER TABLE Product ADD COLUMN cuisineId VARCHAR(191) NULL;
ALTER TABLE Product ADD COLUMN images LONGTEXT NULL;
ALTER TABLE Product ADD COLUMN dietaryTags TEXT NULL;
ALTER TABLE Product ADD COLUMN allergens TEXT NULL;
ALTER TABLE Category ADD COLUMN cuisineId VARCHAR(191) NULL;
ALTER TABLE OrderItem ADD COLUMN selectedOptions TEXT NULL;
ALTER TABLE PayrollRecord ADD COLUMN paidBy VARCHAR(191) NULL;

INSERT INTO Branch (id, name, slug, address, phone, city, hours, isActive, createdAt, updatedAt)
VALUES
  ('branch-deepcut-001', 'Deepcut', 'deepcut', '67 Deepcut Bridge Road, Deepcut, Farnborough, Surrey, GU16 6QP', '+44 1235 611707', 'Deepcut', 'Daily 4:00 PM - 10:00 PM', 1, NOW(3), NOW(3)),
  ('branch-farnborough-001', 'Farnborough', 'farnborough', '12 High Street, Farnborough, Hampshire, GU14 7NA', '+44 1235 611707', 'Farnborough', 'Daily 4:00 PM - 10:00 PM', 1, NOW(3), NOW(3))
ON DUPLICATE KEY UPDATE name=VALUES(name), address=VALUES(address), phone=VALUES(phone), city=VALUES(city), hours=VALUES(hours), isActive=1;

UPDATE User SET role='SUPER_ADMIN', branchId=NULL WHERE role='ADMIN';
