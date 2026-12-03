import { Prisma } from '@prisma/client';
import { ConfigService } from '@nestjs/config';
import { PrismaService, SoftDeleteService } from '@gvray/core';
import {
  CatalogsService,
  CreateCatalogDto,
  EquipmentService,
  FilterTypesService,
  UpdateFilterTypeDto,
} from '@gvray/domain';

/**
 * equipment 域真实 PostgreSQL 集成测试。
 *
 * 与 `test/harness` 的 mock e2e 不同：本文件直接实例化真实 `PrismaService`
 * 与真实业务 Service，不使用任何 Prisma mock，用于验证"调用形状"之外的真实
 * 数据库语义（唯一索引、软删占用、事务回滚、外键）。
 *
 * 环境要求：
 * - `pnpm test:harness:up` 启动 `docker-compose.test.yml` 中的 postgres-test
 *   （localhost:5433，库 `gvray_admin_test`）；
 * - 测试库已应用 migrations（`prisma/migrations/` 的全部迁移）。
 *
 * 安全约束：只允许连接 5433 上的 `gvray_admin_test`，任何其他连接串直接拒绝，
 * 绝不对开发库（5432 / gvray_dev）写入。
 */
const DEFAULT_TEST_DATABASE_URL =
  'postgresql://postgres:test@localhost:5433/gvray_admin_test';
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || DEFAULT_TEST_DATABASE_URL;

/** 拒绝非专用测试库连接串：端口必须是 5433，库名必须是 gvray_admin_test。 */
function assertIsTestDatabase(url: string): void {
  const parsed = new URL(url);
  const database = parsed.pathname.replace(/^\//, '').split('?')[0];
  if (parsed.port !== '5433' || database !== 'gvray_admin_test') {
    throw new Error(
      `Refusing to run real-DB integration tests against non-test database ` +
        `(${parsed.hostname}:${parsed.port}/${database}). Expected ` +
        `postgresql://postgres:test@localhost:5433/gvray_admin_test.`,
    );
  }
}

interface HttpExceptionLike {
  getStatus?: () => number;
  message?: string;
}

/** 断言调用抛出指定 HTTP 状态与错误码；解析成功则测试失败。 */
async function expectHttpError(
  action: Promise<unknown>,
  status: number,
  message: string,
): Promise<void> {
  try {
    await action;
  } catch (error) {
    const err = error as HttpExceptionLike;
    if (typeof err.getStatus !== 'function') {
      throw error;
    }
    expect(err.getStatus()).toBe(status);
    expect(err.message).toContain(message);
    return;
  }
  throw new Error(`Expected HTTP ${status} (${message}) but the call resolved`);
}

describe('Equipment domain real PostgreSQL integration (e2e)', () => {
  let prisma: PrismaService;
  let equipmentService: EquipmentService;
  let catalogsService: CatalogsService;
  let filterTypesService: FilterTypesService;

  beforeAll(async () => {
    assertIsTestDatabase(TEST_DATABASE_URL);
    // PrismaClient 从 process.env.DATABASE_URL 解析数据源，务必在实例化前指向测试库。
    process.env.DATABASE_URL = TEST_DATABASE_URL;

    prisma = new PrismaService();
    await prisma.$connect();

    const softDelete = new SoftDeleteService(prisma);
    const configService = new ConfigService();
    equipmentService = new EquipmentService(prisma, configService, softDelete);
    catalogsService = new CatalogsService(prisma, configService, softDelete);
    filterTypesService = new FilterTypesService(
      prisma,
      configService,
      softDelete,
    );

    const tables = await prisma.$queryRaw<Array<{ table_name: string }>>(
      Prisma.sql`
        SELECT table_name FROM information_schema.tables
        WHERE table_schema = 'public'
          AND table_name IN (
            'equipment', 'filters', 'filter_types',
            'equipment_brands', 'equipment_catalogs', 'equipment_filters'
          )`,
    );
    if (tables.length !== 6) {
      throw new Error(
        'Test database schema is missing equipment tables. ' +
          'Apply migrations to localhost:5433/gvray_admin_test before running.',
      );
    }
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    // 测试间隔离：清空 equipment 域表。CASCADE 会连带清理引用它们的表
    // （favorites / history / inquiry_lines 等），仅限本专用测试库。
    await prisma.$executeRawUnsafe(
      'TRUNCATE TABLE "equipment_filters", "equipment", "filters", ' +
        '"filter_types", "equipment_catalogs", "equipment_brands" ' +
        'RESTART IDENTITY CASCADE',
    );
  });

  /* ── Fixtures（直接用 Prisma 建数据，被测行为仍走真实 Service） ── */

  function createEquipmentFixture(model = 'EQ-MODEL') {
    return prisma.equipment.create({
      data: { brandName: 'Fixture Brand', model, catalogName: 'Fixture Cat' },
    });
  }

  function createFilterFixture(model: string, typeName = 'HYD') {
    return prisma.filter.create({
      data: { model, typeName, status: 'enabled' },
    });
  }

  function createCatalogFixture(name: string) {
    return prisma.equipmentCatalog.create({ data: { name } });
  }

  function createFilterTypeFixture(name: string, code: string) {
    return prisma.filterType.create({ data: { name, code } });
  }

  it('1) attachFilters 传不存在的 filterId → 400 EQUIPMENT_FILTER_NOT_AVAILABLE（不是 500）', async () => {
    const equipment = await createEquipmentFixture();

    await expectHttpError(
      equipmentService.attachFilters(equipment.equipmentId, [
        '00000000-0000-4000-8000-000000000000',
      ]),
      400,
      'EQUIPMENT_FILTER_NOT_AVAILABLE',
    );

    // 事务内先校验后写入，失败时不应留下任何关联行。
    const count = await prisma.equipmentFilter.count({
      where: { equipmentId: equipment.equipmentId },
    });
    expect(count).toBe(0);
  });

  it('2) 对已软删 equipment 挂载滤清器 → 404', async () => {
    const equipment = await createEquipmentFixture();
    const filter = await createFilterFixture('FILTER-2');
    await prisma.equipment.update({
      where: { equipmentId: equipment.equipmentId },
      data: { deletedAt: new Date() },
    });

    await expectHttpError(
      equipmentService.attachFilters(equipment.equipmentId, [filter.filterId]),
      404,
      'EQUIPMENT_EQUIPMENT_NOT_FOUND',
    );
  });

  it('3) filterIds 去重计数语义：added 等于实际插入数，重复 ID 不重复计数', async () => {
    const equipment = await createEquipmentFixture();
    const [f1, f2, f3] = await Promise.all([
      createFilterFixture('FILTER-3-A'),
      createFilterFixture('FILTER-3-B'),
      createFilterFixture('FILTER-3-C'),
    ]);

    const first = await equipmentService.attachFilters(equipment.equipmentId, [
      f1.filterId,
      f2.filterId,
      f2.filterId,
      f3.filterId,
    ]);
    expect(first).toEqual({ added: 3, skipped: 0 });

    const second = await equipmentService.attachFilters(equipment.equipmentId, [
      f1.filterId,
      f2.filterId,
      f3.filterId,
    ]);
    expect(second).toEqual({ added: 0, skipped: 3 });

    const count = await prisma.equipmentFilter.count({
      where: { equipmentId: equipment.equipmentId },
    });
    expect(count).toBe(3);
  });

  it('4) restore 成功：deletedAt 置空且可再次查询到', async () => {
    const catalog = await createCatalogFixture('RESTORE-OK');
    await prisma.equipmentCatalog.update({
      where: { catalogId: catalog.catalogId },
      data: { deletedAt: new Date() },
    });

    const restored = await catalogsService.restore(catalog.catalogId);
    expect(restored.catalogId).toBe(catalog.catalogId);

    const row = await prisma.equipmentCatalog.findUnique({
      where: { catalogId: catalog.catalogId },
    });
    expect(row?.deletedAt).toBeNull();

    // 读路径恢复可见。
    const found = await catalogsService.findOne(catalog.catalogId);
    expect(found.catalogId).toBe(catalog.catalogId);
  });

  it('5) 对未软删记录 restore → 409 *_NOT_DELETED', async () => {
    const catalog = await createCatalogFixture('RESTORE-ACTIVE');

    await expectHttpError(
      catalogsService.restore(catalog.catalogId),
      409,
      'EQUIPMENT_CATALOG_NOT_DELETED',
    );
  });

  it('6) 恢复时“活跃唯一键冲突”不可达：唯一索引全局生效（软删行仍占用）', async () => {
    const softDeleted = await createCatalogFixture('SHARED-NAME');
    await prisma.equipmentCatalog.update({
      where: { catalogId: softDeleted.catalogId },
      data: { deletedAt: new Date() },
    });

    // 直连 DB 再插同 name 活跃行会被唯一索引拒绝 —— 活跃与软删同键无法共存，
    // 因此 restore 的 assertUniqueActive 活跃冲突分支在真实 schema 下不可构造。
    await expect(
      prisma.equipmentCatalog.create({ data: { name: 'SHARED-NAME' } }),
    ).rejects.toMatchObject({ code: 'P2002' });

    // 正常数据状态下恢复不会遇到活跃冲突，可成功恢复。
    const restored = await catalogsService.restore(softDeleted.catalogId);
    expect(restored.catalogId).toBe(softDeleted.catalogId);
  });

  it('7) 软删行占用唯一索引：create 同唯一键 → *_DUPLICATED_SOFT_DELETED（不是裸 P2002）', async () => {
    const softDeleted = await createCatalogFixture('DUP-SOFT');
    await catalogsService.remove(softDeleted.catalogId);

    await expectHttpError(
      catalogsService.create({ name: 'DUP-SOFT' } as CreateCatalogDto),
      409,
      'EQUIPMENT_CATALOG_NAME_DUPLICATED_SOFT_DELETED',
    );
  });

  it('8) B2C 设备详情排除已软删滤清器（先 enabled 后软删，嵌套数组不再返回）', async () => {
    const equipment = await createEquipmentFixture('MODEL-8');
    const filter = await createFilterFixture('FILTER-8');
    await prisma.equipmentFilter.create({
      data: { equipmentId: equipment.equipmentId, filterId: filter.filterId },
    });

    const before = await equipmentService.findOne(equipment.equipmentId, {
      visibility: 'anonymous',
    });
    expect(before.equipmentFilters).toHaveLength(1);
    expect(before.equipmentFilters?.[0]?.filterId).toBe(filter.filterId);

    await prisma.filter.update({
      where: { filterId: filter.filterId },
      data: { deletedAt: new Date() },
    });

    const after = await equipmentService.findOne(equipment.equipmentId, {
      visibility: 'anonymous',
    });
    expect(after.equipmentFilters).toHaveLength(0);

    // 关联行本身仍在，只是读路径按 Filter.deletedAt 过滤。
    const joinCount = await prisma.equipmentFilter.count({
      where: { equipmentId: equipment.equipmentId },
    });
    expect(joinCount).toBe(1);
  });

  it('9) FilterType 引用阻断：活跃 Filter 引用时改 code / 删除 → 409；仅软删引用时放行', async () => {
    const filterType = await createFilterTypeFixture('OIL-TYPE', 'OIL');
    const filter = await createFilterFixture('FILTER-9', 'OIL');

    await expectHttpError(
      filterTypesService.update(filterType.filterTypeId, {
        code: 'ENGINE_OIL',
      } as UpdateFilterTypeDto),
      409,
      'EQUIPMENT_FILTER_TYPE_IN_USE',
    );
    await expectHttpError(
      filterTypesService.remove(filterType.filterTypeId),
      409,
      'EQUIPMENT_FILTER_TYPE_IN_USE',
    );

    // 引用该类型的 Filter 软删后，类型变更 / 删除均放行。
    await prisma.filter.update({
      where: { filterId: filter.filterId },
      data: { deletedAt: new Date() },
    });

    const updated = await filterTypesService.update(filterType.filterTypeId, {
      code: 'ENGINE_OIL',
    } as UpdateFilterTypeDto);
    expect(updated.code).toBe('ENGINE_OIL');

    await filterTypesService.remove(filterType.filterTypeId);
    const row = await prisma.filterType.findUnique({
      where: { filterTypeId: filterType.filterTypeId },
    });
    expect(row?.deletedAt).not.toBeNull();
  });
});
