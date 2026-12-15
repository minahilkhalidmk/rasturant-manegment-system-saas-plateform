import { randomUUID } from 'crypto';
import { logger } from './logger.js';

function sqlString(value: string): string {
  return `'${String(value).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

function col(row: any, key: string): string {
  return String(row?.[key] ?? row?.[key.toLowerCase()] ?? row?.[key.toUpperCase()] ?? '');
}

async function quoteUserTable(prisma: any): Promise<string> {
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(`
      SELECT TABLE_NAME AS tableName
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
        AND LOWER(TABLE_NAME) = 'user'
      LIMIT 1
    `);
    const name = col(rows?.[0] || {}, 'tableName') || 'User';
    return `\`${name.replace(/`/g, '')}\``;
  } catch {
    return '`User`';
  }
}

async function userColumns(prisma: any, tableSql: string): Promise<Set<string>> {
  const names = new Set<string>();
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(`SHOW COLUMNS FROM ${tableSql}`);
    for (const row of rows || []) {
      const field = col(row, 'Field') || col(row, 'field');
      if (field) names.add(field);
    }
  } catch (err: any) {
    logger.warn(`[register] SHOW COLUMNS failed: ${err?.message || err}`);
  }
  return names;
}

async function repairRoleColumn(prisma: any, tableSql: string): Promise<void> {
  const attempts = [
    `ALTER TABLE ${tableSql} MODIFY COLUMN \`role\` VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER'`,
    `ALTER TABLE ${tableSql} CHANGE \`role\` \`role\` VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER'`,
    `ALTER TABLE ${tableSql} MODIFY COLUMN role VARCHAR(32) NOT NULL DEFAULT 'CUSTOMER'`,
  ];
  for (const sql of attempts) {
    try {
      await prisma.$executeRawUnsafe(sql);
      logger.info(`[register] role column repaired`);
      return;
    } catch (err: any) {
      logger.warn(`[register] ${sql} -> ${err?.message || err}`);
    }
  }
}

function normalizeUkPhone(phone?: string): string {
  if (!phone) return '';
  let str = phone.trim();
  if (str.startsWith('+44')) {
    str = str.substring(3).trim();
  } else if (str.startsWith('0044')) {
    str = str.substring(4).trim();
  } else if (str.startsWith('44') && str.length > 9) {
    str = str.substring(2).trim();
  }
  if (str.startsWith('0')) {
    str = str.substring(1).trim();
  }
  return str ? `+44 ${str}` : '';
}

export async function createCustomerUser(
  prisma: any,
  data: {
    name: string;
    email: string;
    phone: string;
    passwordHash: string;
    role?: string;
    branchId?: string | null;
    tenantId?: string;
  }
): Promise<{
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  branchId: string | null;
  tenantId: string;
}> {
  const tableSql = await quoteUserTable(prisma);
  await repairRoleColumn(prisma, tableSql);
  try {
    await prisma.$executeRawUnsafe(`ALTER TABLE ${tableSql} MODIFY COLUMN \`password\` VARCHAR(255) NOT NULL`);
  } catch {
    // ignore
  }
  try {
    await prisma.$executeRawUnsafe(
      `ALTER TABLE ${tableSql} ADD COLUMN \`tenantId\` VARCHAR(191) NOT NULL DEFAULT 'tenant-default'`
    );
  } catch {
    // already exists
  }

  const existing: any[] = await prisma.$queryRawUnsafe(
    `SELECT id FROM ${tableSql} WHERE email = ${sqlString(data.email)} LIMIT 1`
  );
  if (Array.isArray(existing) && existing[0]) {
    const error: any = new Error('DUPLICATE_EMAIL');
    error.code = 'DUPLICATE_EMAIL';
    throw error;
  }

  const id = randomUUID();
  const role = data.role || 'CUSTOMER';
  const tenantId = data.tenantId || 'tenant-default';
  const branchId = data.branchId || null;
  const columns = await userColumns(prisma, tableSql);
  const normalizedPhone = normalizeUkPhone(data.phone) || data.phone;
  const values: Record<string, string> = {
    id: sqlString(id),
    tenantId: sqlString(tenantId),
    name: sqlString(data.name),
    email: sqlString(data.email),
    phone: sqlString(normalizedPhone.slice(0, 20)),
    password: sqlString(data.passwordHash),
    role: sqlString(role),
    ...(branchId ? { branchId: sqlString(branchId) } : {}),
    createdAt: 'NOW(3)',
    updatedAt: 'NOW(3)',
  };

  const insertCols = Object.keys(values).filter((key) => columns.size === 0 || columns.has(key));
  const sql = `INSERT INTO ${tableSql} (${insertCols.map((c) => `\`${c}\``).join(', ')}) VALUES (${insertCols
    .map((c) => values[c])
    .join(', ')})`;

  try {
    await prisma.$executeRawUnsafe(sql);
  } catch (err: any) {
    logger.error(`[register] insert failed: ${err?.message || err} | sql=${sql}`);
    throw err;
  }

  return {
    id,
    name: data.name,
    email: data.email,
    phone: normalizedPhone.slice(0, 20),
    role,
    branchId,
    tenantId,
  };
}

export async function updateCustomerProfile(
  prisma: any,
  userId: string,
  patch: { name?: string; phone?: string; savedAddresses?: unknown; savedCards?: unknown }
): Promise<any> {
  const tableSql = await quoteUserTable(prisma);
  for (const column of ['savedAddresses', 'savedCards']) {
    try {
      await prisma.$executeRawUnsafe(`ALTER TABLE ${tableSql} ADD COLUMN \`${column}\` LONGTEXT NULL`);
    } catch {
      // already exists
    }
  }

  const columns = await userColumns(prisma, tableSql);
  const has = (name: string) => columns.size === 0 || columns.has(name);
  const sets: string[] = [];
  if (patch.name !== undefined && has('name')) sets.push(`\`name\` = ${sqlString(patch.name)}`);
  if (patch.phone !== undefined && has('phone')) {
    const norm = normalizeUkPhone(patch.phone) || patch.phone;
    sets.push(`\`phone\` = ${sqlString(norm.slice(0, 20))}`);
  }
  if (patch.savedAddresses !== undefined && has('savedAddresses')) {
    sets.push(`\`savedAddresses\` = ${sqlString(JSON.stringify(patch.savedAddresses || []))}`);
  }
  if (patch.savedCards !== undefined && has('savedCards')) {
    sets.push(`\`savedCards\` = ${sqlString(JSON.stringify(patch.savedCards || []))}`);
  }
  if (has('updatedAt')) sets.push('`updatedAt` = NOW(3)');

  if (!sets.length) {
    throw new Error('No profile fields could be saved on this database.');
  }

  await prisma.$executeRawUnsafe(
    `UPDATE ${tableSql} SET ${sets.join(', ')} WHERE \`id\` = ${sqlString(userId)} LIMIT 1`
  );

  const rows: any[] = await prisma.$queryRawUnsafe(
    `SELECT * FROM ${tableSql} WHERE \`id\` = ${sqlString(userId)} LIMIT 1`
  );
  return rows?.[0] || null;
}

export async function findCustomerById(prisma: any, userId: string): Promise<any | null> {
  if (!userId) return null;
  const tableSql = await quoteUserTable(prisma);
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM ${tableSql} WHERE \`id\` = ${sqlString(userId)} LIMIT 1`
    );
    return rows?.[0] || null;
  } catch (err: any) {
    logger.warn(`[profile] findById failed: ${err?.message || err}`);
    return null;
  }
}

export async function findCustomerByEmail(prisma: any, email: string): Promise<any | null> {
  if (!email) return null;
  const tableSql = await quoteUserTable(prisma);
  try {
    const rows: any[] = await prisma.$queryRawUnsafe(
      `SELECT * FROM ${tableSql} WHERE \`email\` = ${sqlString(email)} LIMIT 1`
    );
    return rows?.[0] || null;
  } catch (err: any) {
    logger.warn(`[login] findByEmail failed: ${err?.message || err}`);
    return null;
  }
}

export async function updateCustomerPassword(prisma: any, userId: string, passwordHash: string): Promise<void> {
  const tableSql = await quoteUserTable(prisma);
  await prisma.$executeRawUnsafe(
    `UPDATE ${tableSql} SET \`password\` = ${sqlString(passwordHash)}, \`updatedAt\` = NOW(3) WHERE \`id\` = ${sqlString(userId)} LIMIT 1`
  );
}
