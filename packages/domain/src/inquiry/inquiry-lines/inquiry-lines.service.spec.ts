/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-return, @typescript-eslint/no-unsafe-argument, @typescript-eslint/require-await */
import { NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService, SoftDeleteService } from '@gvray/core';
import { InquiryPricingService } from '../pricing/inquiry-pricing.service';
import { ACTIVE_FILTER_WHERE } from '../../equipment/filters/active-filter';
import { InquiryLinesService } from './inquiry-lines.service';

/**
 * 管理端询价明细引用滤清器时的门禁：与 B2C 对齐，只接受
 * “存在 + enabled + 未软删”的滤清器——否则运营可以把已禁用产品写进询价。
 */
function createPrismaMock() {
  const prisma: any = {
    inquiry: { findUnique: jest.fn() },
    inquiryLine: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    filter: { findFirst: jest.fn() },
    $transaction: jest.fn(async (cb: (tx: any) => unknown) => cb(prisma)),
  };
  return prisma;
}

function createService(prisma: any) {
  return new InquiryLinesService(
    prisma as PrismaService,
    {} as ConfigService,
    {} as SoftDeleteService,
    new InquiryPricingService(prisma as PrismaService),
  );
}

describe('InquiryLinesService 滤清器可用性门禁', () => {
  it('create：引用不可用滤清器 → 404，且查询恒带 enabled/未软删条件', async () => {
    const prisma = createPrismaMock();
    prisma.inquiry.findUnique.mockResolvedValue({ deletedAt: null });
    prisma.filter.findFirst.mockResolvedValue(null);
    const service = createService(prisma);

    await expect(
      service.create({ inquiryId: 'i-1', filterId: 'f-1' } as any),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.filter.findFirst).toHaveBeenCalledWith({
      where: { filterId: 'f-1', ...ACTIVE_FILTER_WHERE },
    });
  });

  it('update：切换 filterId 到不可用滤清器 → 404', async () => {
    const prisma = createPrismaMock();
    prisma.inquiryLine.findUnique.mockResolvedValue({
      inquiryLineId: 'l-1',
      inquiryId: 'i-1',
      filterId: 'f-old',
      deletedAt: null,
    });
    prisma.filter.findFirst.mockResolvedValue(null);
    const service = createService(prisma);

    await expect(
      service.update('l-1', { filterId: 'f-1' } as any),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.filter.findFirst).toHaveBeenCalledWith({
      where: { filterId: 'f-1', ...ACTIVE_FILTER_WHERE },
    });
  });
});
