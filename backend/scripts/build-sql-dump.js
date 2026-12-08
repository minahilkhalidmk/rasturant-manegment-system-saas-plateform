const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

// Scrypt password hasher matching admin-token.ts
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

function escapeSql(str) {
  if (str === null || str === undefined) return 'NULL';
  return `'${String(str).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

// Read seed.ts content to extract cuisinesData, categoriesData and productsData
const seedFileContent = fs.readFileSync(path.join(__dirname, '../prisma/seed.ts'), 'utf8');

const cuiMatch = seedFileContent.match(/const cuisinesData = ([\s\S]*?]);\s*const cuisinesMap/);
if (!cuiMatch) throw new Error('Could not find cuisinesData in seed.ts');
const cuisinesData = eval(cuiMatch[1]);

const catMatch = seedFileContent.match(/const categoriesData = ([\s\S]*?]);\s*const categoriesMap/);
if (!catMatch) throw new Error('Could not find categoriesData in seed.ts');
const categoriesData = eval(catMatch[1]);

const prodMatch = seedFileContent.match(/const productsData = ([\s\S]*?]);\s*for \(const p of productsData\)/);
if (!prodMatch) throw new Error('Could not find productsData in seed.ts');
const productsData = eval(prodMatch[1]);

console.log(`Loaded ${cuisinesData.length} cuisines, ${categoriesData.length} categories and ${productsData.length} products.`);

const sqlLines = [];

sqlLines.push(`-- ========================================================`);
sqlLines.push(`-- TOP WOK RESTAURANT - COMPLETE CPANEL MYSQL DATABASE DUMP`);
sqlLines.push(`-- Generated: ${new Date().toISOString()}`);
sqlLines.push(`-- Database Engine: MySQL / MariaDB (InnoDB, utf8mb4)`);
sqlLines.push(`-- Includes: Complete DDL Schema + Multi-Cuisine Seed Data`);
sqlLines.push(`-- NO MIGRATIONS REQUIRED AFTER IMPORT`);
sqlLines.push(`-- ========================================================\n`);

sqlLines.push(`SET NAMES utf8mb4;`);
sqlLines.push(`SET FOREIGN_KEY_CHECKS = 0;\n`);

// Clean drop to prevent stale duplicates from old test runs
sqlLines.push(`-- Clean Drop Existing Tables
DROP TABLE IF EXISTS \`OrderItem\`;
DROP TABLE IF EXISTS \`Order\`;
DROP TABLE IF EXISTS \`Ingredient\`;
DROP TABLE IF EXISTS \`ProductOption\`;
DROP TABLE IF EXISTS \`ProductOptionGroup\`;
DROP TABLE IF EXISTS \`Product\`;
DROP TABLE IF EXISTS \`Category\`;
DROP TABLE IF EXISTS \`Cuisine\`;
DROP TABLE IF EXISTS \`Coupon\`;
DROP TABLE IF EXISTS \`PayrollRecord\`;
DROP TABLE IF EXISTS \`Employee\`;
DROP TABLE IF EXISTS \`StaffRole\`;
DROP TABLE IF EXISTS \`StoreSettings\`;
DROP TABLE IF EXISTS \`Rider\`;
DROP TABLE IF EXISTS \`User\`;
DROP TABLE IF EXISTS \`Branch\`;\n`);

// DDL: Tables
sqlLines.push(`-- 1. Branch Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Branch\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`slug\` VARCHAR(191) NOT NULL,
  \`address\` TEXT NOT NULL,
  \`phone\` VARCHAR(191) NOT NULL,
  \`city\` VARCHAR(191) NOT NULL,
  \`hours\` VARCHAR(191) NOT NULL DEFAULT 'Daily 4:00 PM – 10:00 PM',
  \`isActive\` BOOLEAN NOT NULL DEFAULT true,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Branch_slug_key\` (\`slug\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 2. User Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`User\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`email\` VARCHAR(191) NOT NULL,
  \`phone\` VARCHAR(191) NULL,
  \`password\` VARCHAR(255) NOT NULL,
  \`role\` VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER',
  \`branchId\` VARCHAR(191) NULL,
  \`savedAddresses\` LONGTEXT NULL,
  \`savedCards\` LONGTEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`User_email_key\` (\`email\`),
  KEY \`User_branchId_fkey\` (\`branchId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 3. Rider Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Rider\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`branchId\` VARCHAR(191) NOT NULL,
  \`fullName\` VARCHAR(191) NOT NULL,
  \`phone\` VARCHAR(191) NOT NULL,
  \`vehicleType\` VARCHAR(191) NOT NULL DEFAULT 'SCOOTER',
  \`status\` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
  \`notes\` TEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`Rider_branchId_fkey\` (\`branchId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 4. Cuisine Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Cuisine\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`slug\` VARCHAR(191) NOT NULL,
  \`imageUrl\` LONGTEXT NULL,
  \`displayOrder\` INT NOT NULL DEFAULT 1,
  \`isActive\` BOOLEAN NOT NULL DEFAULT true,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Cuisine_slug_key\` (\`slug\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 5. Category Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Category\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`cuisineId\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`slug\` VARCHAR(191) NOT NULL,
  \`description\` LONGTEXT NULL,
  \`imageUrl\` LONGTEXT NULL,
  \`displayOrder\` INT NOT NULL DEFAULT 1,
  \`isActive\` BOOLEAN NOT NULL DEFAULT true,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Category_slug_key\` (\`slug\`),
  KEY \`Category_cuisineId_fkey\` (\`cuisineId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 6. Product Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Product\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`cuisineId\` VARCHAR(191) NOT NULL,
  \`categoryId\` VARCHAR(191) NOT NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`slug\` VARCHAR(191) NOT NULL,
  \`description\` LONGTEXT NULL,
  \`price\` DOUBLE NOT NULL,
  \`cuisine\` VARCHAR(191) NOT NULL DEFAULT 'korean',
  \`imageUrl\` LONGTEXT NULL,
  \`images\` LONGTEXT NULL,
  \`isPopular\` BOOLEAN NOT NULL DEFAULT false,
  \`isBestSeller\` BOOLEAN NOT NULL DEFAULT false,
  \`isAvailable\` BOOLEAN NOT NULL DEFAULT true,
  \`stockQuantity\` INT NOT NULL DEFAULT 50,
  \`lowStockThreshold\` INT NOT NULL DEFAULT 10,
  \`dietaryTags\` LONGTEXT NULL,
  \`allergens\` LONGTEXT NULL,
  \`recipeIngredients\` LONGTEXT NULL,
  \`optionGroups\` LONGTEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Product_slug_key\` (\`slug\`),
  KEY \`Product_categoryId_fkey\` (\`categoryId\`),
  KEY \`Product_cuisineId_fkey\` (\`cuisineId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 7. Ingredient Table (Kitchen Supplies)`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Ingredient\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`branchId\` VARCHAR(191) NULL,
  \`name\` VARCHAR(191) NOT NULL,
  \`category\` VARCHAR(191) NOT NULL DEFAULT 'GENERAL',
  \`stockQuantity\` INT NOT NULL DEFAULT 100,
  \`unit\` VARCHAR(191) NOT NULL DEFAULT 'units',
  \`lowStockThreshold\` INT NOT NULL DEFAULT 20,
  \`costPerUnit\` DOUBLE NOT NULL DEFAULT 1.0,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`Ingredient_branchId_fkey\` (\`branchId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 8. Order Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Order\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`orderNumber\` VARCHAR(191) NOT NULL,
  \`customerId\` VARCHAR(191) NULL,
  \`customerName\` VARCHAR(191) NOT NULL,
  \`customerEmail\` VARCHAR(191) NOT NULL,
  \`customerPhone\` VARCHAR(191) NOT NULL,
  \`branchId\` VARCHAR(191) NULL,
  \`orderType\` VARCHAR(32) NOT NULL DEFAULT 'DELIVERY',
  \`deliveryAddress\` LONGTEXT NULL,
  \`notes\` TEXT NULL,
  \`status\` VARCHAR(32) NOT NULL DEFAULT 'RECEIVED',
  \`paymentStatus\` VARCHAR(32) NOT NULL DEFAULT 'UNDER_PROCESSING',
  \`paymentMethod\` VARCHAR(32) NOT NULL DEFAULT 'CASH_ON_DELIVERY',
  \`subtotal\` DOUBLE NOT NULL,
  \`deliveryFee\` DOUBLE NOT NULL DEFAULT 0,
  \`discount\` DOUBLE NOT NULL DEFAULT 0,
  \`totalAmount\` DOUBLE NOT NULL,
  \`couponCode\` VARCHAR(191) NULL,
  \`revolutOrderId\` VARCHAR(191) NULL,
  \`riderId\` VARCHAR(191) NULL,
  \`riderName\` VARCHAR(191) NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Order_orderNumber_key\` (\`orderNumber\`),
  KEY \`Order_branchId_fkey\` (\`branchId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 9. OrderItem Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`OrderItem\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`orderId\` VARCHAR(191) NOT NULL,
  \`productId\` VARCHAR(191) NOT NULL,
  \`productName\` VARCHAR(191) NOT NULL,
  \`quantity\` INT NOT NULL,
  \`unitPrice\` DOUBLE NOT NULL,
  \`itemTotal\` DOUBLE NOT NULL,
  \`notes\` TEXT NULL,
  \`selectedOptions\` TEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`OrderItem_orderId_fkey\` (\`orderId\`),
  KEY \`OrderItem_productId_fkey\` (\`productId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 10. Coupon Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Coupon\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`code\` VARCHAR(191) NOT NULL,
  \`discountPercent\` DOUBLE NOT NULL,
  \`isActive\` BOOLEAN NOT NULL DEFAULT true,
  \`minOrderAmount\` DOUBLE NULL DEFAULT 0,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`Coupon_code_key\` (\`code\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 11. StaffRole Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`StaffRole\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`title\` VARCHAR(191) NOT NULL,
  \`defaultHourlyRate\` DOUBLE NOT NULL DEFAULT 15.0,
  \`description\` TEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  UNIQUE KEY \`StaffRole_title_key\` (\`title\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 12. Employee Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`Employee\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`branchId\` VARCHAR(191) NULL,
  \`roleId\` VARCHAR(191) NOT NULL,
  \`fullName\` VARCHAR(191) NOT NULL,
  \`phone\` VARCHAR(191) NOT NULL,
  \`hourlyRate\` DOUBLE NOT NULL DEFAULT 15.0,
  \`assignedShiftHours\` DOUBLE NOT NULL DEFAULT 8.0,
  \`status\` VARCHAR(191) NOT NULL DEFAULT 'ACTIVE',
  \`hireDate\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`Employee_branchId_fkey\` (\`branchId\`),
  KEY \`Employee_roleId_fkey\` (\`roleId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 13. PayrollRecord Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`PayrollRecord\` (
  \`id\` VARCHAR(191) NOT NULL,
  \`employeeId\` VARCHAR(191) NOT NULL,
  \`date\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`hoursWorked\` DOUBLE NOT NULL,
  \`hourlyRateApplied\` DOUBLE NOT NULL,
  \`totalAmountCalculated\` DOUBLE NOT NULL,
  \`bonus\` DOUBLE NOT NULL DEFAULT 0.0,
  \`deductions\` DOUBLE NOT NULL DEFAULT 0.0,
  \`netPayable\` DOUBLE NOT NULL,
  \`isPaid\` BOOLEAN NOT NULL DEFAULT false,
  \`paidAt\` DATETIME(3) NULL,
  \`paidBy\` VARCHAR(191) NULL,
  \`paymentMethod\` VARCHAR(191) NULL DEFAULT 'CASH',
  \`notes\` TEXT NULL,
  \`createdAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`),
  KEY \`PayrollRecord_employeeId_fkey\` (\`employeeId\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

sqlLines.push(`-- 14. StoreSettings Table`);
sqlLines.push(`CREATE TABLE IF NOT EXISTS \`StoreSettings\` (
  \`id\` VARCHAR(191) NOT NULL DEFAULT 'default-settings',
  \`deliveryFee\` DOUBLE NOT NULL DEFAULT 2.50,
  \`freeDeliveryThreshold\` DOUBLE NOT NULL DEFAULT 25.00,
  \`currency\` VARCHAR(191) NOT NULL DEFAULT 'GBP',
  \`updatedAt\` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (\`id\`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n`);

// StoreSettings
sqlLines.push(`-- Seed StoreSettings`);
sqlLines.push(`INSERT INTO \`StoreSettings\` (\`id\`, \`deliveryFee\`, \`freeDeliveryThreshold\`, \`currency\`)
VALUES ('default-settings', 2.50, 25.00, 'GBP')
ON DUPLICATE KEY UPDATE \`deliveryFee\`=VALUES(\`deliveryFee\`), \`freeDeliveryThreshold\`=VALUES(\`freeDeliveryThreshold\`);\n`);

// Branches
sqlLines.push(`-- Seed Branches`);
const branches = [
  {
    id: 'branch-deepcut-001',
    name: 'Deepcut',
    slug: 'deepcut',
    address: '1 Deepcut Bridge Road, Deepcut, Camberley, Surrey, GU16 6QY',
    phone: '+44 1252 838888',
    city: 'Camberley / Deepcut',
    hours: 'Daily 4:00 PM – 10:00 PM',
  },
  {
    id: 'branch-farnborough-001',
    name: 'Farnborough',
    slug: 'farnborough',
    address: '12 High Street, Farnborough, Hampshire, GU14 7NA',
    phone: '+44 1252 511111',
    city: 'Farnborough',
    hours: 'Daily 4:00 PM – 10:00 PM',
  },
];

branches.forEach(b => {
  sqlLines.push(`INSERT INTO \`Branch\` (\`id\`, \`name\`, \`slug\`, \`address\`, \`phone\`, \`city\`, \`hours\`, \`isActive\`)
VALUES (${escapeSql(b.id)}, ${escapeSql(b.name)}, ${escapeSql(b.slug)}, ${escapeSql(b.address)}, ${escapeSql(b.phone)}, ${escapeSql(b.city)}, ${escapeSql(b.hours)}, 1)
ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`address\`=VALUES(\`address\`), \`phone\`=VALUES(\`phone\`), \`city\`=VALUES(\`city\`);`);
});
sqlLines.push('');

// Staff Roles
sqlLines.push(`-- Seed Staff Roles`);
const staffRoles = [
  { id: 'role-chef-001', title: 'Head Chef', defaultHourlyRate: 18.5, description: 'Kitchen executive management and menu quality control' },
  { id: 'role-cook-002', title: 'Kitchen Staff / Wok Cook', defaultHourlyRate: 14.0, description: 'Wok cooking, preparation, mandu and fry stations' },
  { id: 'role-rider-003', title: 'Delivery Rider', defaultHourlyRate: 12.5, description: 'Local hot food deliveries across branch postal zones' },
  { id: 'role-foh-004', title: 'Front of House / Cashier', defaultHourlyRate: 12.0, description: 'Customer orders, takeaway collections and POS operation' },
  { id: 'role-mgr-005', title: 'Shift Manager', defaultHourlyRate: 16.5, description: 'Daily floor management and stock reconciliation' },
];

staffRoles.forEach(r => {
  sqlLines.push(`INSERT INTO \`StaffRole\` (\`id\`, \`title\`, \`defaultHourlyRate\`, \`description\`)
VALUES (${escapeSql(r.id)}, ${escapeSql(r.title)}, ${r.defaultHourlyRate}, ${escapeSql(r.description)})
ON DUPLICATE KEY UPDATE \`title\`=VALUES(\`title\`), \`defaultHourlyRate\`=VALUES(\`defaultHourlyRate\`);`);
});
sqlLines.push('');

// Users
sqlLines.push(`-- Seed Administrative Staff Accounts (Password: admin123 / branch123)`);
const users = [
  {
    id: 'user-admin-001',
    name: 'Top Wok Super Admin',
    email: 'admin@topwok.com',
    phone: '+44 1252 511111',
    password: hashPassword('admin123'),
    role: 'SUPER_ADMIN',
    branchId: null,
  },
  {
    id: 'user-branch-deepcut',
    name: 'Deepcut Branch Admin',
    email: 'deepcut@topwok.com',
    phone: '+44 1252 838888',
    password: hashPassword('branch123'),
    role: 'BRANCH_ADMIN',
    branchId: 'branch-deepcut-001',
  },
  {
    id: 'user-branch-farnborough',
    name: 'Farnborough Branch Admin',
    email: 'farnborough@topwok.com',
    phone: '+44 1252 511111',
    password: hashPassword('branch123'),
    role: 'BRANCH_ADMIN',
    branchId: 'branch-farnborough-001',
  },
];

users.forEach(u => {
  sqlLines.push(`INSERT INTO \`User\` (\`id\`, \`name\`, \`email\`, \`phone\`, \`password\`, \`role\`, \`branchId\`)
VALUES (${escapeSql(u.id)}, ${escapeSql(u.name)}, ${escapeSql(u.email)}, ${escapeSql(u.phone)}, ${escapeSql(u.password)}, ${escapeSql(u.role)}, ${escapeSql(u.branchId)})
ON DUPLICATE KEY UPDATE \`role\`=VALUES(\`role\`), \`name\`=VALUES(\`name\`), \`branchId\`=VALUES(\`branchId\`);`);
});
sqlLines.push('');

// Coupon
sqlLines.push(`-- Seed Default Coupons`);
sqlLines.push(`INSERT INTO \`Coupon\` (\`id\`, \`code\`, \`discountPercent\`, \`minOrderAmount\`, \`isActive\`)
VALUES ('coupon-welcome10', 'WELCOME10', 10.0, 15.00, 1)
ON DUPLICATE KEY UPDATE \`discountPercent\`=10.0;\n`);

// Seed Cuisines (Korean, Chinese, Thai, Malaysian, Japanese)
sqlLines.push(`-- Seed Cuisines`);
const cuiMap = {};
cuisinesData.forEach((c, idx) => {
  const cuiId = `cuisine-${c.slug}-00${idx + 1}`;
  cuiMap[c.slug] = cuiId;
  sqlLines.push(`INSERT INTO \`Cuisine\` (\`id\`, \`name\`, \`slug\`, \`imageUrl\`, \`displayOrder\`, \`isActive\`)
VALUES (${escapeSql(cuiId)}, ${escapeSql(c.name)}, ${escapeSql(c.slug)}, ${escapeSql(c.imageUrl)}, ${c.displayOrder || (idx + 1)}, 1)
ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`imageUrl\`=VALUES(\`imageUrl\`), \`displayOrder\`=VALUES(\`displayOrder\`);`);
});
sqlLines.push('');

// Seed Categories
sqlLines.push(`-- Seed Categories`);
const catMap = {};
categoriesData.forEach((c, idx) => {
  const catId = `cat-${c.slug}`;
  catMap[c.slug] = catId;
  const parentCuiId = cuiMap[c.cuisineSlug] || cuiMap['korean'];
  sqlLines.push(`INSERT INTO \`Category\` (\`id\`, \`cuisineId\`, \`name\`, \`slug\`, \`description\`, \`imageUrl\`, \`displayOrder\`, \`isActive\`)
VALUES (${escapeSql(catId)}, ${escapeSql(parentCuiId)}, ${escapeSql(c.name)}, ${escapeSql(c.slug)}, ${escapeSql(c.description || '')}, ${escapeSql(c.imageUrl || '')}, ${c.displayOrder || (idx + 1)}, 1)
ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`description\`=VALUES(\`description\`), \`imageUrl\`=VALUES(\`imageUrl\`), \`cuisineId\`=VALUES(\`cuisineId\`), \`displayOrder\`=VALUES(\`displayOrder\`);`);
});
sqlLines.push('');

// Seed Products
sqlLines.push(`-- Seed Menu Items & Products (Total: ${productsData.length})`);
productsData.forEach((p, idx) => {
  const prodId = `prod-${p.slug || idx + 1}`;
  const parentCuiId = cuiMap[p.cuisineSlug] || cuiMap['korean'];
  const catId = catMap[p.categorySlug] || catMap['korean-appetizers'];
  const desc = p.description || p.name;
  const imageUrl = p.imageUrl || 'https://images.unsplash.com/photo-1541696432-82c6da8ce7bf?w=800';
  const imagesJson = JSON.stringify([imageUrl]);
  const allergensJson = JSON.stringify(p.allergens || []);
  const dietaryTagsJson = JSON.stringify(['Chef Special']);

  sqlLines.push(`INSERT INTO \`Product\` (\`id\`, \`cuisineId\`, \`categoryId\`, \`name\`, \`slug\`, \`description\`, \`price\`, \`cuisine\`, \`imageUrl\`, \`images\`, \`isPopular\`, \`isBestSeller\`, \`isAvailable\`, \`stockQuantity\`, \`lowStockThreshold\`, \`dietaryTags\`, \`allergens\`)
VALUES (${escapeSql(prodId)}, ${escapeSql(parentCuiId)}, ${escapeSql(catId)}, ${escapeSql(p.name)}, ${escapeSql(p.slug)}, ${escapeSql(desc)}, ${Number(p.price || 9.99)}, ${escapeSql(p.cuisineSlug || 'korean')}, ${escapeSql(imageUrl)}, ${escapeSql(imagesJson)}, 1, 1, 1, 50, 10, ${escapeSql(dietaryTagsJson)}, ${escapeSql(allergensJson)})
ON DUPLICATE KEY UPDATE \`name\`=VALUES(\`name\`), \`price\`=VALUES(\`price\`), \`description\`=VALUES(\`description\`), \`allergens\`=VALUES(\`allergens\`), \`cuisineId\`=VALUES(\`cuisineId\`), \`categoryId\`=VALUES(\`categoryId\`), \`cuisine\`=VALUES(\`cuisine\`);`);
});

sqlLines.push('\nSET FOREIGN_KEY_CHECKS = 1;\n');
sqlLines.push(`-- ========================================================`);
sqlLines.push(`-- COMPLETED. Total dishes seeded: ${productsData.length}`);
sqlLines.push(`-- ========================================================`);

const outputPath = path.join(__dirname, '../../topwok_cpanel_database.sql');
fs.writeFileSync(outputPath, sqlLines.join('\n'), 'utf8');
console.log(`Generated complete database setup SQL file at: ${outputPath}`);
console.log(`File size: ${fs.statSync(outputPath).size} bytes`);
