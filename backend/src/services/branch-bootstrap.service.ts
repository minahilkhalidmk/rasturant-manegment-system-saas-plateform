import { randomUUID } from 'crypto';
import { getPrismaClient } from '../config/database.js';
import { DEFAULT_BRANCHES, DEFAULT_BRANCH_ID } from '../config/branches.js';
import { hashPassword } from '../utils/admin-token.js';
import { logger } from '../utils/logger.js';

async function runSql(prisma: any, sql: string, label: string): Promise<boolean> {
  try {
    await prisma.$executeRawUnsafe(sql);
    logger.info(`[schema] OK ${label}`);
    return true;
  } catch (err: any) {
    const msg = String(err?.message || err);
    if (/Duplicate column|already exists|Duplicate key name|Duplicate entry/i.test(msg)) {
      logger.info(`[schema] exists ${label}`);
      return true;
    }
    logger.warn(`[schema] skip ${label}: ${msg}`);
    return false;
  }
}

function sqlString(value: string): string {
  return `'${value.replace(/\\/g, '\\\\').replace(/'/g, "''").replace(/\u2013|\u2014/g, '-')}'`;
}

export async function bootstrapBranches(): Promise<void> {
  const prisma = getPrismaClient() as any;
  if (!prisma) return;

  try {
    await ensureLiveSchema(prisma);
    await seedBranchesAndStaff(prisma);
    logger.info('Database schema, branches, and staff accounts are ready.');
  } catch (err: any) {
    logger.error(`Database bootstrap failed: ${err?.message || err}`);
  }
}

async function ensureLiveSchema(prisma: any): Promise<void> {
  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS \`User\` (
      id VARCHAR(191) NOT NULL,
      name VARCHAR(191) NOT NULL,
      email VARCHAR(191) NOT NULL,
      phone VARCHAR(191) NULL,
      password VARCHAR(191) NOT NULL,
      role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER',
      branchId VARCHAR(191) NULL,
      savedAddresses LONGTEXT NULL,
      savedCards LONGTEXT NULL,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY User_email_key (email)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    'create User',
  );

  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS Branch (
      id VARCHAR(191) NOT NULL,
      name VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL,
      address TEXT NOT NULL,
      phone VARCHAR(191) NOT NULL,
      city VARCHAR(191) NOT NULL,
      hours VARCHAR(191) NOT NULL DEFAULT 'Daily 4:00 PM – 10:00 PM',
      isActive BOOLEAN NOT NULL DEFAULT true,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY Branch_slug_key (slug)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    'create Branch',
  );

  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS Rider (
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
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    'create Rider',
  );

  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS Coupon (
      id VARCHAR(191) NOT NULL,
      code VARCHAR(191) NOT NULL,
      discountPercent DOUBLE NOT NULL,
      isActive BOOLEAN NOT NULL DEFAULT true,
      minOrderAmount DOUBLE NULL DEFAULT 0,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE KEY Coupon_code_key (code)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    'create Coupon',
  );

  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS StoreSettings (
      id VARCHAR(191) NOT NULL,
      deliveryFee DOUBLE NOT NULL DEFAULT 2.50,
      freeDeliveryThreshold DOUBLE NOT NULL DEFAULT 25.00,
      currency VARCHAR(191) NOT NULL DEFAULT 'GBP',
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
    'create StoreSettings',
  );

  // VARCHAR is more compatible on cPanel than expanding a MySQL ENUM.
  await runSql(
    prisma,
    `ALTER TABLE \`User\` MODIFY COLUMN role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER'`,
    'User.role VARCHAR',
  );
  await runSql(
    prisma,
    `ALTER TABLE \`User\` MODIFY COLUMN password VARCHAR(255) NOT NULL`,
    'User.password VARCHAR(255)',
  );
  await runSql(
    prisma,
    `ALTER TABLE \`User\` MODIFY COLUMN phone VARCHAR(32) NULL`,
    'User.phone VARCHAR(32)',
  );
  await runSql(
    prisma,
    `ALTER TABLE \`Order\` MODIFY COLUMN paymentMethod VARCHAR(32) NOT NULL DEFAULT 'CASH_ON_DELIVERY'`,
    'Order.paymentMethod VARCHAR',
  );
  await runSql(
    prisma,
    `ALTER TABLE \`Order\` MODIFY COLUMN status VARCHAR(32) NOT NULL DEFAULT 'RECEIVED'`,
    'Order.status VARCHAR',
  );

  const widens = [
    ['Product.imageUrl LONGTEXT', 'ALTER TABLE Product MODIFY COLUMN imageUrl LONGTEXT NULL'],
    ['Product.images LONGTEXT', 'ALTER TABLE Product MODIFY COLUMN images LONGTEXT NULL'],
    ['Product.optionGroups LONGTEXT', 'ALTER TABLE Product MODIFY COLUMN optionGroups LONGTEXT NULL'],
    ['Product.recipeIngredients LONGTEXT', 'ALTER TABLE Product MODIFY COLUMN recipeIngredients LONGTEXT NULL'],
    ['Product.description LONGTEXT', 'ALTER TABLE Product MODIFY COLUMN description LONGTEXT NULL'],
    ['Category.imageUrl LONGTEXT', 'ALTER TABLE Category MODIFY COLUMN imageUrl LONGTEXT NULL'],
    ['Cuisine.imageUrl LONGTEXT', 'ALTER TABLE Cuisine MODIFY COLUMN imageUrl LONGTEXT NULL'],
  ];
  for (const [label, sql] of widens) {
    await runSql(prisma, sql, label);
  }

  const alters = [
    ['User.branchId', 'ALTER TABLE `User` ADD COLUMN branchId VARCHAR(191) NULL'],
    ['User.savedAddresses', 'ALTER TABLE `User` ADD COLUMN savedAddresses LONGTEXT NULL'],
    ['User.savedCards', 'ALTER TABLE `User` ADD COLUMN savedCards LONGTEXT NULL'],
    ['Order.branchId', 'ALTER TABLE `Order` ADD COLUMN branchId VARCHAR(191) NULL'],
    ['Order.customerId', 'ALTER TABLE `Order` ADD COLUMN customerId VARCHAR(191) NULL'],
    ['Order.couponCode', 'ALTER TABLE `Order` ADD COLUMN couponCode VARCHAR(191) NULL'],
    ['Order.riderId', 'ALTER TABLE `Order` ADD COLUMN riderId VARCHAR(191) NULL'],
    ['Order.riderName', 'ALTER TABLE `Order` ADD COLUMN riderName VARCHAR(191) NULL'],
    ['Order.revolutOrderId', 'ALTER TABLE `Order` ADD COLUMN revolutOrderId VARCHAR(191) NULL'],
    ['Employee.branchId', 'ALTER TABLE Employee ADD COLUMN branchId VARCHAR(191) NULL'],
    ['Ingredient.branchId', 'ALTER TABLE Ingredient ADD COLUMN branchId VARCHAR(191) NULL'],
    ['Product.optionGroups', 'ALTER TABLE Product ADD COLUMN optionGroups TEXT NULL'],
    ['Product.recipeIngredients', 'ALTER TABLE Product ADD COLUMN recipeIngredients TEXT NULL'],
    ['Product.cuisineId', 'ALTER TABLE Product ADD COLUMN cuisineId VARCHAR(191) NULL'],
    ['Product.images', 'ALTER TABLE Product ADD COLUMN images LONGTEXT NULL'],
    ['Product.dietaryTags', 'ALTER TABLE Product ADD COLUMN dietaryTags TEXT NULL'],
    ['Product.allergens', 'ALTER TABLE Product ADD COLUMN allergens TEXT NULL'],
    ['Category.cuisineId', 'ALTER TABLE Category ADD COLUMN cuisineId VARCHAR(191) NULL'],
    ['OrderItem.selectedOptions', 'ALTER TABLE OrderItem ADD COLUMN selectedOptions TEXT NULL'],
    ['PayrollRecord.paidBy', 'ALTER TABLE PayrollRecord ADD COLUMN paidBy VARCHAR(191) NULL'],
    ['StoreSettings.storeTemplate', "ALTER TABLE StoreSettings ADD COLUMN storeTemplate VARCHAR(32) NOT NULL DEFAULT 'editorial'"],
    ['StoreSettings.templateLocked', 'ALTER TABLE StoreSettings ADD COLUMN templateLocked BOOLEAN NOT NULL DEFAULT false'],
    ['StoreSettings.brandName', "ALTER TABLE StoreSettings ADD COLUMN brandName VARCHAR(120) NULL DEFAULT 'RestroOS'"],
    ['StoreSettings.brandTagline', "ALTER TABLE StoreSettings ADD COLUMN brandTagline VARCHAR(191) NULL DEFAULT 'Multi-Branch Restaurant Management & Ordering'"],
    ['StoreSettings.logoUrl', 'ALTER TABLE StoreSettings ADD COLUMN logoUrl TEXT NULL'],
    ['StoreSettings.footerDescription', 'ALTER TABLE StoreSettings ADD COLUMN footerDescription TEXT NULL'],
    ['StoreSettings.footerPhone', 'ALTER TABLE StoreSettings ADD COLUMN footerPhone VARCHAR(64) NULL'],
    ['StoreSettings.footerEmail', 'ALTER TABLE StoreSettings ADD COLUMN footerEmail VARCHAR(120) NULL'],
    ['StoreSettings.footerAddress', 'ALTER TABLE StoreSettings ADD COLUMN footerAddress VARCHAR(255) NULL'],
    ['StoreSettings.footerHours', 'ALTER TABLE StoreSettings ADD COLUMN footerHours VARCHAR(120) NULL'],
    ['StoreSettings.footerCopyright', 'ALTER TABLE StoreSettings ADD COLUMN footerCopyright VARCHAR(191) NULL'],
    ['User.tenantId', "ALTER TABLE `User` ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Branch.tenantId', "ALTER TABLE Branch ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Rider.tenantId', "ALTER TABLE Rider ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Cuisine.tenantId', "ALTER TABLE Cuisine ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Category.tenantId', "ALTER TABLE Category ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Product.tenantId', "ALTER TABLE Product ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Ingredient.tenantId', "ALTER TABLE Ingredient ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Order.tenantId', "ALTER TABLE `Order` ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Coupon.tenantId', "ALTER TABLE Coupon ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['StaffRole.tenantId', "ALTER TABLE StaffRole ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['Employee.tenantId', "ALTER TABLE Employee ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['PayrollRecord.tenantId', "ALTER TABLE PayrollRecord ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
    ['StoreSettings.tenantId', "ALTER TABLE StoreSettings ADD COLUMN tenantId VARCHAR(191) NOT NULL DEFAULT 'tenant-default'"],
  ];

  await runSql(
    prisma,
    `CREATE TABLE IF NOT EXISTS Tenant (
      id VARCHAR(191) NOT NULL,
      name VARCHAR(191) NOT NULL,
      slug VARCHAR(191) NOT NULL,
      ownerEmail VARCHAR(191) NOT NULL,
      isActive BOOLEAN NOT NULL DEFAULT true,
      createdAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      updatedAt DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
      PRIMARY KEY (id),
      UNIQUE INDEX Tenant_slug_key (slug)
    ) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    'create Tenant table',
  );

  for (const [label, sql] of alters) {
    await runSql(prisma, sql, `add ${label}`);
  }

  // Convert single-column unique keys to per-tenant composite unique keys so separate restaurants can share slugs/codes/titles
  const tenantIndexMigrations: [string, string][] = [
    ['drop Branch_slug_key', 'ALTER TABLE Branch DROP INDEX Branch_slug_key'],
    ['add Branch_tenantId_slug_key', 'ALTER TABLE Branch ADD UNIQUE INDEX Branch_tenantId_slug_key (tenantId, slug)'],
    ['drop Cuisine_slug_key', 'ALTER TABLE Cuisine DROP INDEX Cuisine_slug_key'],
    ['add Cuisine_tenantId_slug_key', 'ALTER TABLE Cuisine ADD UNIQUE INDEX Cuisine_tenantId_slug_key (tenantId, slug)'],
    ['drop Category_slug_key', 'ALTER TABLE Category DROP INDEX Category_slug_key'],
    ['add Category_tenantId_slug_key', 'ALTER TABLE Category ADD UNIQUE INDEX Category_tenantId_slug_key (tenantId, slug)'],
    ['drop Product_slug_key', 'ALTER TABLE Product DROP INDEX Product_slug_key'],
    ['add Product_tenantId_slug_key', 'ALTER TABLE Product ADD UNIQUE INDEX Product_tenantId_slug_key (tenantId, slug)'],
    ['drop Order_orderNumber_key', 'ALTER TABLE `Order` DROP INDEX Order_orderNumber_key'],
    ['add Order_tenantId_orderNumber_key', 'ALTER TABLE `Order` ADD UNIQUE INDEX Order_tenantId_orderNumber_key (tenantId, orderNumber)'],
    ['drop Coupon_code_key', 'ALTER TABLE Coupon DROP INDEX Coupon_code_key'],
    ['add Coupon_tenantId_code_key', 'ALTER TABLE Coupon ADD UNIQUE INDEX Coupon_tenantId_code_key (tenantId, code)'],
    ['drop StaffRole_title_key', 'ALTER TABLE StaffRole DROP INDEX StaffRole_title_key'],
    ['add StaffRole_tenantId_title_key', 'ALTER TABLE StaffRole ADD UNIQUE INDEX StaffRole_tenantId_title_key (tenantId, title)'],
    ['add StoreSettings_tenantId_key', 'ALTER TABLE StoreSettings ADD UNIQUE INDEX StoreSettings_tenantId_key (tenantId)'],
  ];
  for (const [label, sql] of tenantIndexMigrations) {
    await runSql(prisma, sql, label);
  }

  await runSql(
    prisma,
    `INSERT INTO Tenant (id, name, slug, ownerEmail, isActive, createdAt, updatedAt)
     VALUES ('tenant-default', 'RestroOS', 'default', 'admin@restaurant.local', 1, NOW(3), NOW(3))
     ON DUPLICATE KEY UPDATE isActive=1`,
    'seed default tenant',
  );
}

async function seedBranchesAndStaff(prisma: any): Promise<void> {
  // 1. Ensure all default branches exist in the database first
  for (const branch of DEFAULT_BRANCHES) {
    const hours = sqlString(branch.hours);
    const address = sqlString(branch.address);
    await runSql(
      prisma,
      `INSERT INTO Branch (id, name, slug, address, phone, city, hours, isActive, createdAt, updatedAt)
       VALUES ('${branch.id}', '${branch.name}', '${branch.slug}', ${address}, '${branch.phone}', '${branch.city}', ${hours}, 1, NOW(3), NOW(3))
       ON DUPLICATE KEY UPDATE name=VALUES(name), slug=VALUES(slug), address=VALUES(address), phone=VALUES(phone), city=VALUES(city), hours=VALUES(hours), isActive=1`,
      `seed branch ${branch.slug}`,
    );
  }

  try {
    await prisma.employee.updateMany({ where: { branchId: null }, data: { branchId: DEFAULT_BRANCH_ID } });
  } catch (err: any) {
    logger.warn(`[schema] employee branch backfill: ${err?.message || err}`);
  }
  try {
    await prisma.ingredient.updateMany({ where: { branchId: null }, data: { branchId: DEFAULT_BRANCH_ID } });
  } catch (err: any) {
    logger.warn(`[schema] ingredient branch backfill: ${err?.message || err}`);
  }

  await runSql(
    prisma,
    "ALTER TABLE `User` MODIFY COLUMN `role` VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER'",
    'widen User.role column',
  );

  await runSql(
    prisma,
    `UPDATE \`User\` SET role='SUPER_ADMIN', branchId=NULL WHERE role='ADMIN'`,
    'promote ADMIN to SUPER_ADMIN',
  );

  await upsertStaffUser(prisma, {
    email: process.env.DEVELOPER_ADMIN_EMAIL || 'developer@restroos.dev',
    name: 'Platform Developer',
    role: 'PLATFORM_ADMIN',
    branchId: null,
    password: process.env.DEVELOPER_ADMIN_PASSWORD || 'devadmin123',
  });

  await upsertStaffUser(prisma, {
    email: process.env.DEFAULT_ADMIN_EMAIL || 'admin@restaurant.local',
    name: 'Super Admin',
    role: 'SUPER_ADMIN',
    branchId: null,
    password: process.env.DEFAULT_ADMIN_PASSWORD || 'admin123',
  });
  await upsertStaffUser(prisma, {
    email: 'main@restaurant.local',
    name: 'Main Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[0].id,
    password: process.env.DEFAULT_BRANCH_PASSWORD || 'branch123',
  });
  await upsertStaffUser(prisma, {
    email: 'downtown@restaurant.local',
    name: 'Downtown Branch Admin',
    role: 'BRANCH_ADMIN',
    branchId: DEFAULT_BRANCHES[1].id,
    password: process.env.DEFAULT_BRANCH_PASSWORD || 'branch123',
  });
}

async function upsertStaffUser(
  prisma: any,
  account: { email: string; name: string; role: string; branchId: string | null; password: string },
): Promise<void> {
  const email = account.email.replace(/'/g, "''");
  const name = account.name.replace(/'/g, "''");
  const branchSql = account.branchId ? `'${account.branchId}'` : 'NULL';

  try {
    const rows = await prisma.$queryRawUnsafe(`SELECT id, password FROM \`User\` WHERE email='${email}' LIMIT 1`);
    if (Array.isArray(rows) && rows[0]?.id) {
      await runSql(
        prisma,
        `UPDATE \`User\` SET name='${name}', role='${account.role}', branchId=${branchSql} WHERE email='${email}'`,
        `update staff ${account.email}`,
      );
      if (!String(rows[0].password || '').startsWith('scrypt$')) {
        const hashed = hashPassword(account.password);
        await runSql(
          prisma,
          `UPDATE \`User\` SET password='${hashed}' WHERE email='${email}'`,
          `rehash staff ${account.email}`,
        );
      }
      return;
    }
  } catch (err: any) {
    logger.warn(`[schema] lookup ${account.email}: ${err?.message || err}`);
  }

  const hashed = hashPassword(account.password);
  await runSql(
    prisma,
    `INSERT INTO \`User\` (id, name, email, phone, password, role, branchId, createdAt, updatedAt)
     VALUES ('${randomUUID()}', '${name}', '${email}', '', '${hashed}', '${account.role}', ${branchSql}, NOW(3), NOW(3))`,
    `create staff ${account.email}`,
  );
}
