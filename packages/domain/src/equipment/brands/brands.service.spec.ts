/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService, SoftDeleteService, VisibilityOpts } from '@gvray/core';
import { BrandsService } from './brands.service';
import { HotBrandCandidateSource } from './hot-candidate-source';
import { HotRankBrand } from './hot-ranking';

/**
 * 字典类实体的 restore 契约：软删行恢复前要复核 name/slug 的活跃冲突。
 */
function createPrismaMock() {
  const prisma: any = {
    equipmentBrand: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  };
  return prisma;
}

function createService(prisma: any) {
  return new BrandsService(
    prisma as PrismaService,
    {} as ConfigService,
    new SoftDeleteService(prisma as PrismaService),
    {} as HotBrandCandidateSource,
  );
}

describe('BrandsService.restore', () => {
  it('品牌不存在 → 404', async () => {
    const prisma = createPrismaMock();
    prisma.equipmentBrand.findUnique.mockResolvedValue(null);
    const service = createService(prisma);

    await expect(service.restore('b-1')).rejects.toThrow(NotFoundException);
  });

  it('品牌未软删 → 409', async () => {
    const prisma = createPrismaMock();
    prisma.equipmentBrand.findUnique.mockResolvedValue({
      brandId: 'b-1',
      name: 'Bosch',
      slug: null,
      deletedAt: null,
    });
    const service = createService(prisma);

    await expect(service.restore('b-1')).rejects.toThrow(ConflictException);
    expect(prisma.equipmentBrand.update).not.toHaveBeenCalled();
  });

  it('name 仍被活跃品牌占用 → 409 DUPLICATED', async () => {
    const prisma = createPrismaMock();
    prisma.equipmentBrand.findUnique.mockResolvedValue({
      brandId: 'b-1',
      name: 'Bosch',
      slug: null,
      deletedAt: new Date(),
    });
    prisma.equipmentBrand.findFirst.mockResolvedValue({ id: 2 });
    const service = createService(prisma);

    await expect(service.restore('b-1')).rejects.toThrow(
      'EQUIPMENT_BRAND_NAME_DUPLICATED',
    );
  });

  it('成功恢复：清空 deletedAt，name/slug 均排除自身校验', async () => {
    const prisma = createPrismaMock();
    prisma.equipmentBrand.findUnique.mockResolvedValue({
      brandId: 'b-1',
      name: 'Bosch',
      slug: 'bosch',
      deletedAt: new Date(),
    });
    prisma.equipmentBrand.findFirst.mockResolvedValue(null);
    prisma.equipmentBrand.update.mockResolvedValue({
      brandId: 'b-1',
      name: 'Bosch',
      slug: 'bosch',
      deletedAt: null,
    });
    const service = createService(prisma);

    const result = await service.restore('b-1', 'u-1');

    expect(prisma.equipmentBrand.findFirst).toHaveBeenNthCalledWith(1, {
      where: {
        name: 'Bosch',
        NOT: { brandId: 'b-1' },
        deletedAt: null,
      },
      select: { id: true },
    });
    // assertUniqueActive 每个键查两次（活跃 / 软删），slug 是第 3 次调用。
    expect(prisma.equipmentBrand.findFirst).toHaveBeenNthCalledWith(3, {
      where: {
        slug: 'bosch',
        NOT: { brandId: 'b-1' },
        deletedAt: null,
      },
      select: { id: true },
    });
    expect(prisma.equipmentBrand.update).toHaveBeenCalledWith({
      where: { brandId: 'b-1' },
      data: { deletedAt: null, updatedById: 'u-1' },
    });
    expect(result.brandId).toBe('b-1');
  });
});

describe('BrandsService.findHot 可见性与排序', () => {
  const rows: HotRankBrand[] = [
    {
      brandId: 'hot',
      name: '热门品牌',
      isHot: true,
      hotOrder: 0,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      brandId: 'disabled',
      name: '禁用品牌',
      isHot: false,
      hotOrder: null,
      createdAt: new Date('2026-01-02T00:00:00Z'),
    },
    {
      brandId: 'plain',
      name: '普通品牌',
      isHot: false,
      hotOrder: null,
      createdAt: new Date('2026-01-03T00:00:00Z'),
    },
  ];
  const deviceCounts = new Map([
    ['hot', 5],
    ['plain', 10],
    ['disabled', 0],
  ]);

  function createHotService(seen: VisibilityOpts[]) {
    const prisma = createPrismaMock();
    const source: HotBrandCandidateSource = {
      fetchCandidates: (opts) => {
        seen.push(opts);
        return Promise.resolve({ brands: rows, deviceCounts });
      },
    };
    return new BrandsService(
      prisma as PrismaService,
      {} as ConfigService,
      new SoftDeleteService(prisma as PrismaService),
      source,
    );
  }

  it('默认匿名视图：向候选源传 anonymous，排序输出不变', async () => {
    const seen: VisibilityOpts[] = [];
    const service = createHotService(seen);

    const result = await service.findHot({ limit: 3 });

    expect(seen).toEqual([{ visibility: 'anonymous' }]);
    expect(result.map((row) => row.brandId)).toEqual([
      'hot',
      'plain',
      'disabled',
    ]);
  });

  it('admin 视图：向候选源传 admin，排序结果与匿名视图一致', async () => {
    const seen: VisibilityOpts[] = [];
    const service = createHotService(seen);

    const anonymousResult = await service.findHot({ limit: 3 });
    const adminResult = await service.findHot(
      { limit: 3 },
      { visibility: 'admin' },
    );

    expect(seen).toEqual([
      { visibility: 'anonymous' },
      { visibility: 'admin' },
    ]);
    expect(adminResult.map((row) => row.brandId)).toEqual(
      anonymousResult.map((row) => row.brandId),
    );
  });
});
