import { CategoryRepository } from './category.repository.js';
import { ProductRepository } from './product.repository.js';
import { OrderRepository } from './order.repository.js';
import { CouponRepository } from './coupon.repository.js';
import { SettingsRepository } from './settings.repository.js';
import { CategoryMysqlRepository } from './mysql/category.mysql.repository.js';
import { ProductMysqlRepository } from './mysql/product.mysql.repository.js';
import { OrderMysqlRepository } from './mysql/order.mysql.repository.js';
import { CouponMysqlRepository } from './mysql/coupon.mysql.repository.js';
import { SettingsMysqlRepository } from './mysql/settings.mysql.repository.js';

const defaultCategoryRepo = new CategoryRepository();
const defaultProductRepo = new ProductRepository();
const defaultOrderRepo = new OrderRepository();
const defaultCouponRepo = new CouponRepository();
const defaultSettingsRepo = new SettingsRepository();

let activeCategoryRepo: any = defaultCategoryRepo;
let activeProductRepo: any = defaultProductRepo;
let activeOrderRepo: any = defaultOrderRepo;
let activeCouponRepo: any = defaultCouponRepo;
let activeSettingsRepo: any = defaultSettingsRepo;

export function initializeRepositories(useMysql: boolean): void {
  if (useMysql) {
    activeCategoryRepo = new CategoryMysqlRepository();
    activeProductRepo = new ProductMysqlRepository();
    activeOrderRepo = new OrderMysqlRepository();
    activeCouponRepo = new CouponMysqlRepository();
    activeSettingsRepo = new SettingsMysqlRepository();
  } else {
    activeCategoryRepo = defaultCategoryRepo;
    activeProductRepo = defaultProductRepo;
    activeOrderRepo = defaultOrderRepo;
    activeCouponRepo = defaultCouponRepo;
    activeSettingsRepo = defaultSettingsRepo;
  }
}

export function getActiveCategoryRepository(): CategoryRepository | CategoryMysqlRepository {
  return activeCategoryRepo;
}

export function getActiveProductRepository(): ProductRepository | ProductMysqlRepository {
  return activeProductRepo;
}

export function getActiveOrderRepository(): OrderRepository | OrderMysqlRepository {
  return activeOrderRepo;
}

export function getActiveCouponRepository(): CouponRepository | CouponMysqlRepository {
  return activeCouponRepo;
}

export function getActiveSettingsRepository(): SettingsRepository | SettingsMysqlRepository {
  return activeSettingsRepo;
}


