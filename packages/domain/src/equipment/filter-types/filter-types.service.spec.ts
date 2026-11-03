/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return */
import { ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService, SoftDeleteService } from '@gvray/core';
import { FilterTypesService } from './filter-types.service';

function createPrismaMock() {
  const prisma: any = {
    filterType: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    filter: { count: jest.fn() },
  };
  return prisma;
}

function createService(prisma: any) {
  return new FilterTypesService(
    prisma as PrismaService,
    {} as ConfigService,
    new SoftDeleteService(prisma as PrismaService),
  );
}

describe('FilterTypesService 活跃 Filter 引用阻断', () => {
  const existing = {
    filterTypeId: 'ft-1',
    name: 'Oil',
    code: 'OIL',
    deletedAt: null,
  };

  it('code 变更且旧 code 仍被活跃 Filter 引用 → 409，不更新', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findUnique.mockResolvedValue(existing);
    prisma.filterType.findFirst.mockResolvedValue(null);
    prisma.filter.count.mockResolvedValue(2);
    const service = createService(prisma);

    const error = await service
      .update('ft-1', { code: 'AIR' })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).message).toContain(
      'EQUIPMENT_FILTER_TYPE_IN_USE',
    );
    expect((error as ConflictException).message).toContain(
      'code "OIL" referenced by 2 active filter(s)',
    );
    // 判定基准是未软删的 Filter
    expect(prisma.filter.count).toHaveBeenCalledWith({
      where: { typeName: 'OIL', deletedAt: null },
    });
    expect(prisma.filterType.update).not.toHaveBeenCalled();
  });

  it('code 变更且无活跃引用 → 成功更新', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findUnique.mockResolvedValue(existing);
    prisma.filterType.findFirst.mockResolvedValue(null);
    prisma.filter.count.mockResolvedValue(0);
    prisma.filterType.update.mockResolvedValue({ ...existing, code: 'AIR' });
    const service = createService(prisma);

    const result = await service.update('ft-1', { code: 'AIR' }, 'u-1');

    expect(prisma.filterType.update).toHaveBeenCalledWith({
      where: { filterTypeId: 'ft-1' },
      data: { code: 'AIR', updatedById: 'u-1' },
    });
    expect(result.code).toBe('AIR');
  });

  it('仅改 name → 不触发引用计数', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findUnique.mockResolvedValue(existing);
    prisma.filterType.findFirst.mockResolvedValue(null);
    prisma.filterType.update.mockResolvedValue({
      ...existing,
      name: 'New Oil',
    });
    const service = createService(prisma);

    await service.update('ft-1', { name: 'New Oil' });

    expect(prisma.filter.count).not.toHaveBeenCalled();
    expect(prisma.filterType.update).toHaveBeenCalled();
  });

  it('批量删除含被引用类型 → 整批拒绝，不调用 updateMany', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findMany.mockResolvedValue([
      { filterTypeId: 'ft-free', code: 'AIR' },
      { filterTypeId: 'ft-used', code: 'OIL' },
    ]);
    prisma.filter.count.mockResolvedValueOnce(0).mockResolvedValueOnce(1);
    const service = createService(prisma);

    await expect(service.removeMany(['ft-free', 'ft-used'])).rejects.toThrow(
      /EQUIPMENT_FILTER_TYPE_IN_USE: code "OIL" referenced by 1 active filter\(s\)/,
    );
    expect(prisma.filterType.updateMany).not.toHaveBeenCalled();
  });

  it('单条删除被引用类型 → 409，不执行软删除', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findUnique.mockResolvedValue(existing);
    prisma.filter.count.mockResolvedValue(3);
    const service = createService(prisma);

    await expect(service.remove('ft-1')).rejects.toThrow(ConflictException);
    expect(prisma.filterType.update).not.toHaveBeenCalled();
  });

  it('单条删除无引用类型 → 执行软删除', async () => {
    const prisma = createPrismaMock();
    prisma.filterType.findUnique.mockResolvedValue(existing);
    prisma.filter.count.mockResolvedValue(0);
    prisma.filterType.update.mockResolvedValue({
      ...existing,
      deletedAt: new Date(),
    });
    const service = createService(prisma);

    await service.remove('ft-1');

    expect(prisma.filter.count).toHaveBeenCalledWith({
      where: { typeName: 'OIL', deletedAt: null },
    });
    expect(prisma.filterType.update).toHaveBeenCalledWith({
      where: { filterTypeId: 'ft-1' },
      data: { deletedAt: expect.any(Date) },
    });
  });
});
