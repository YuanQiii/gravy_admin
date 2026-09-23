import { randomInt } from 'node:crypto';
import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { plainToInstance } from 'class-transformer';
import { Prisma } from '@prisma/client';
import { PrismaService, BaseService, SoftDeleteService, PaginationData, startOfDay, endOfDay, INQUIRY_STATUS, InquiryStatus, isValidStatusTransition, buildStatusPatch, isInquiryExpired, INQUIRY_NO_PREFIX, INQUIRY_NO_SUFFIX_LENGTH, INQUIRY_NO_SUFFIX_MIN, INQUIRY_NO_SUFFIX_MAX } from '@gvray/core';
import { ACTIVE_FILTER_WHERE } from '../../equipment/filters/active-filter';






import { CreateInquiryDto } from './dto/create-inquiry.dto';
import { UpdateInquiryDto } from './dto/update-inquiry.dto';
import { UpdateInquiryStatusDto } from './dto/update-inquiry-status.dto';
import { QueryInquiryDto } from './dto/query-inquiry.dto';
import { InquiryResponseDto } from './dto/inquiry-response.dto';
import { InquiryDetailResponseDto } from './dto/inquiry-detail-response.dto';
import type { ShippingSnapshotShape } from './dto/shipping-snapshot.shape';
import {
  assertShippingAddressOwned,
  resolveOwnerCustomerId,
} from './shipping-address-ownership';
import { InquiryPricingService } from '../pricing/inquiry-pricing.service';
// 类型仅在编译期引用（creates no runtime module edge），避免 b2c → inquiry → b2c 环
import type { CreateCustomerInquiryDto } from './dto/customer-b2c/create-customer-inquiry.dto';
import type { CreateInquiryLineItemDto } from './dto/customer-b2c/create-inquiry-line-item.dto';

/**
 * 详情读取形状 —— `Inquiry response projection` 接缝的「怎么读」一半
 * （见 CONTEXT.md 词条）。
 *
 * 明细行只取未软删除的，排序交给数据库（`sortOrder` 升序、同值 `createdAt`
 * 升序）而非依赖 `include` 的返回顺序。两个详情方法共用本常量，形状不再各写一份。
 */
const INQUIRY_DETAIL_INCLUDE = {
  inquiryLines: {
    where: { deletedAt: null },
    orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
  },
} satisfies Prisma.InquiryInclude;

/**
 * 快照读取形状 —— 读到的字段与写出的快照字段同源（`ShippingSnapshotShape`）。
 *
 * 额外取出 `customerId`（归属断言）：守卫所需的判断依据与快照在同一次读取内
 * 取得，避免"读完再查一次"的窗口。CustomerAddress 为**有意硬删**
 * （unify-soft-delete-mechanics）：地址存在即可用，无软删态可断言。
 */
const SHIPPING_SNAPSHOT_SELECT = {
  customerId: true,
  receiver: true,
  phone: true,
  province: true,
  city: true,
  district: true,
  detailAddress: true,
  zipCode: true,
} satisfies Prisma.CustomerAddressSelect;

/** 投影入参：Prisma 行（含或不含 `inquiryLines` 关联），纯结构类型。 */
type InquiryProjectionRow = Record<string, unknown>;

/**
 * 编号写入的最大尝试次数（规格「询价单编号生成（随机后缀）」：捕获唯一约束冲突时重试，最多 5 次）。
 *
 * 取 5 而非 3：后缀是随机值，碰撞概率随当月单量线性上升（插入第 k 张时的单次碰撞率
 * ≈ k/10⁶），重试是唯一的兜底。月单量 10⁴ 时单次撞率约 1%，3 次上限的耗尽概率约 1e-6、
 * 5 次约 1e-12；多两次尝试的成本只是一次内存内的随机数重算。
 */
const INQUIRY_NO_MAX_ATTEMPTS = 5;

/** 写入重试所用的保存点名（仅本文件两个写路径使用，不嵌套，故用固定名）。 */
const INQUIRY_NO_SAVEPOINT = 'inquiry_no_attempt';

@Injectable()
export class InquiriesService extends BaseService {
  constructor(
    protected readonly prisma: PrismaService,
    protected readonly configService: ConfigService,
    private readonly softDelete: SoftDeleteService,
    private readonly pricing: InquiryPricingService,
  ) {
    super(prisma, configService);
  }

  // ==================== 响应投影接缝（Inquiry response projection）====================

  /**
   * 列表与写路径的响应形状：`InquiryResponseDto`（不含 `inquiryLines`）。
   *
   * 本接缝是全部出口**唯一**的映射点：出口 DTO 的选择与字段过滤口径都收在这里，
   * 调用方只表达「投影这一行」。给 DTO 增删字段不需要碰任何出口。
   */
  private projectInquiry(row: InquiryProjectionRow): InquiryResponseDto {
    const dto = plainToInstance(InquiryResponseDto, row, {
      excludeExtraneousValues: true,
    });
    dto.isExpired = isInquiryExpired(
      row as { status: string; expiresAt: Date | string | null },
    );
    return dto;
  }

  /**
   * 详情路径的响应形状：`InquiryDetailResponseDto`（含 `inquiryLines`）。
   *
   * 必须与 `INQUIRY_DETAIL_INCLUDE` 配对使用 —— 不带该 include 时
   * `inquiryLines` 会是 `undefined`。
   */
  private projectInquiryDetail(
    row: InquiryProjectionRow,
  ): InquiryDetailResponseDto {
    const dto = plainToInstance(InquiryDetailResponseDto, row, {
      excludeExtraneousValues: true,
    });
    dto.isExpired = isInquiryExpired(
      row as { status: string; expiresAt: Date | string | null },
    );
    return dto;
  }

  /**
   * 读取被引用地址 → 断言可用性与归属 → 产出收货地址快照。
   *
   * 判定部分（存在 + 未软删 + 归属）由 `assertShippingAddressOwned` 单一表达，
   * 客户自助路径与管理端路径共用同一实现 —— 同一不变量不再表达两次。
   *
   * **必须在事务内调用**：读取与后续写入落在同一事务，消除「校验通过 → 地址被删 →
   * 外键 SetNull 静默吞掉」的窗口。
   *
   * @param ownerCustomerId 由 `resolveOwnerCustomerId` 解析：管理端取 `dto.customerId`
   *   （可为 `null`，表示不校验归属 —— 匿名询价与后台未指定客户的既有行为）；
   *   客户自助路径取登录态（必非空）。
   */
  private async resolveShippingSnapshot(
    tx: Prisma.TransactionClient,
    addressId: string,
    ownerCustomerId?: string | null,
  ): Promise<ShippingSnapshotShape> {
    const address = await tx.customerAddress.findUnique({
      where: { addressId },
      select: SHIPPING_SNAPSHOT_SELECT,
    });
    assertShippingAddressOwned(address, ownerCustomerId);
    return {
      shippingReceiver: address.receiver,
      shippingPhone: address.phone,
      shippingProvince: address.province,
      shippingCity: address.city,
      shippingDistrict: address.district,
      shippingDetailAddress: address.detailAddress,
      shippingZipCode: address.zipCode,
    };
  }

  /**
   * 当月编号前缀：`{INQUIRY_NO_PREFIX}{YYYYMM}-`（UTC）。
   *
   * 两个写路径（admin `create` / 客户 `createForCustomer`）共用本方法——前缀的格式
   * 真值只此一处，别再各写一份 `INQ${yyyy}${mm}-`。
   */
  private buildInquiryNoPrefix(now: Date): string {
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    return `${INQUIRY_NO_PREFIX}${yyyy}${mm}-`;
  }

  /**
   * 生成下一个询价单编号候选（**不透明随机后缀**，单次生成）。
   *
   * 后缀是随机值而非序号：唯一性由 `inquiryNo` 的唯一约束兜底，生成方**不读库、不加锁**。
   * 因此这里既没有"当月最大序号"这个概念，也不存在任何反推顺序的入口——2026-09-22
   * 那次 `25P02` 事故的现场（advisory 锁 + `regexp_replace/::int` 解析存量编号求最大值）
   * 已随本实现整体退休，见 ADR 0018（`docs/adr/0018-inquiry-no-opaque-random-suffix.md`）。
   *
   * ⚠️ 碰撞处理**不在这里**：同后缀被占用时由调用方的重试循环捕获 P2002 处理，且必须
   * 经保存点（`writeInSavepoint`）——别把重试收进本方法，它必须与业务写入同循环。
   *
   * 取值域 `[INQUIRY_NO_SUFFIX_MIN, INQUIRY_NO_SUFFIX_MAX]`，用 `randomInt` 的闭区间
   * 取值（避开 `randomBytes % n` 的取模偏置）。碰撞规模边界见 `INQUIRY_NO_SUFFIX_LENGTH`。
   */
  private nextInquiryNo(prefix: string): string {
    const suffix = randomInt(INQUIRY_NO_SUFFIX_MIN, INQUIRY_NO_SUFFIX_MAX + 1);
    return `${prefix}${String(suffix).padStart(INQUIRY_NO_SUFFIX_LENGTH, '0')}`;
  }

  /**
   * 在**保存点**内执行一次编号敏感的写入，使「捕获唯一约束冲突后重试」在
   * PostgreSQL 上真正可行。
   *
   * 为什么必须用保存点：一条语句失败会把整个事务推进 aborted 态，其后任何语句都
   * 只返回 `25P02 current transaction is aborted, commands ignored until end of
   * transaction block`；而 Prisma 的交互式事务**不会**自动回滚到保存点。所以
   * 「catch 住 P2002 再 continue」的重试不仅必然失败，还会用 25P02 盖掉真因
   * （P2002）—— 排查时只能看到一个与业务无关的连接层错误。
   * `ROLLBACK TO SAVEPOINT` 是清除 aborted 态的唯一手段。
   *
   * 只对事务内的写入成立；事务外的 P2002 捕获（如 `createFavorite`、
   * `createWechatCustomer`）不需要保存点，因为事务已整体回滚。
   *
   * @returns 写入成功时返回其结果；唯一约束冲突时回滚保存点并返回 `null`，由调用方重试
   */
  private async writeInSavepoint<T>(
    tx: Prisma.TransactionClient,
    write: () => Promise<T>,
  ): Promise<T | null> {
    await tx.$executeRawUnsafe(`SAVEPOINT ${INQUIRY_NO_SAVEPOINT}`);
    try {
      return await write();
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        await tx.$executeRawUnsafe(
          `ROLLBACK TO SAVEPOINT ${INQUIRY_NO_SAVEPOINT}`,
        );
        return null;
      }
      throw error;
    }
  }

  async create(
    dto: CreateInquiryDto,
    createdById?: string,
  ): Promise<InquiryResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const prefix = this.buildInquiryNoPrefix(new Date());
      const { expiresAt, shippingAddressId, ...rest } = dto;

      // 收货地址快照：与主体同一事务内解析。地址不存在/已软删/不属于该客户 → 400
      // （此前会落到 Prisma 外键错误 → 500，或把他人地址挂到本单上）。
      const shippingSnapshot = shippingAddressId
        ? await this.resolveShippingSnapshot(
            tx,
            shippingAddressId,
            resolveOwnerCustomerId({
              realm: 'admin',
              customerId: dto.customerId,
            }),
          )
        : null;

      for (let attempt = 0; attempt < INQUIRY_NO_MAX_ATTEMPTS; attempt++) {
        const candidate = this.nextInquiryNo(prefix);
        const inquiry = await this.writeInSavepoint(tx, () =>
          tx.inquiry.create({
            data: {
              ...rest,
              ...(shippingSnapshot ?? {}),
              shippingAddressId: shippingAddressId ?? null,
              inquiryNo: candidate,
              status: INQUIRY_STATUS.DRAFT,
              createdById: createdById ?? null,
              ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
            },
          }),
        );
        if (inquiry) {
          return this.projectInquiry(inquiry);
        }
      }
      throw new InternalServerErrorException('INQUIRY_NO_GENERATION_FAILED');
    });
  }

  /**
   * B2C 客户自助创建询价单（所有权下沉到接口）。
   *
   * `customerId` 为首参（来自 `@CurrentCustomer()`），忽略任何 DTO 中的
   * customer 身份字段（DTO 本就不含）；`createdById = null`（B2C 无后台操作员）；
   * 主体 + 明细行在**同一事务**内原子创建（一笔询价是原子业务单元，拆两次调用
   * 会留下孤儿询价）。客户名/邮箱/电话快照自 Customer 记录填充，明细行
   * productName/model/typeName 自 Filter 快照填充；`shippingAddressId` 校验属于
   * 当前客户。
   */
  async createForCustomer(
    customerId: string,
    dto: CreateCustomerInquiryDto,
    lines: CreateInquiryLineItemDto[],
  ): Promise<InquiryResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      // 客户快照（轻量查询，无可用性/存在性断言）：unify-customer-availability-gate
      // 决策 2/3 —— 受保护写路径在 access token TTL 内一致**不**校验客户可用性
      // （存在性/`status`/`deletedAt`），业务状态仅在 refresh 路径校验。
      // 客户行必存在（登录即建号；软删保留行），查询只取快照所需字段；
      // 极端的"行不存在"按无快照处理（与匿名询价的空快照口径一致），不返回 404。
      const customer = await tx.customer.findUnique({
        where: { customerId },
        // 白名单投影，避免把 password 哈希带进内存（仅快照所需字段）
        select: {
          nickName: true,
          email: true,
          phoneNumber: true,
        },
      });

      // 收货地址快照：归属断言与读取同在 `resolveShippingSnapshot` 内、同在事务内。
      // 原先事务外的归属校验已**净删除** —— 同一不变量不再表达两次（状态码与消息不变）。
      const shippingSnapshot = dto.shippingAddressId
        ? await this.resolveShippingSnapshot(
            tx,
            dto.shippingAddressId,
            resolveOwnerCustomerId({ realm: 'customer', customerId }),
          )
        : null;
      // 批量解析明细行快照：一次性按 ACTIVE_FILTER_WHERE（单门禁源）批量查滤清器，
      // 替代逐行 findUnique 的 N+1，且「当前可用性」判定与收藏/浏览保持一致。
      const filterIds = Array.from(
        new Set(lines.filter((l) => l.filterId).map((l) => l.filterId as string)),
      );
      const activeFilters = filterIds.length
        ? await tx.filter.findMany({
            where: { filterId: { in: filterIds }, ...ACTIVE_FILTER_WHERE },
          })
        : [];
      const activeFilterIds = new Set(activeFilters.map((f) => f.filterId));
      const resolvedLines = lines.map((line) => {
        if (line.filterId) {
          if (!activeFilterIds.has(line.filterId)) {
            throw new BadRequestException('FILTER_NOT_AVAILABLE');
          }
          const filter = activeFilters.find((f) => f.filterId === line.filterId)!;
          return {
            productName: filter.model,
            model: filter.model as string | null,
            typeName: (filter.typeName as string | null) ?? null,
          };
        }
        if (line.productName) {
          return { productName: line.productName, model: null, typeName: null };
        }
        throw new BadRequestException('INQUIRY_LINE_PRODUCT_NAME_REQUIRED');
      });

      const prefix = this.buildInquiryNoPrefix(new Date());

      for (let attempt = 0; attempt < INQUIRY_NO_MAX_ATTEMPTS; attempt++) {
        const candidate = this.nextInquiryNo(prefix);
        const inquiry = await this.writeInSavepoint(tx, async () => {
          const created = await tx.inquiry.create({
            data: {
              title: dto.title,
              description: dto.description ?? null,
              inquiryNo: candidate,
              status: INQUIRY_STATUS.DRAFT,
              customerId,
              createdById: null,
              customerName: customer?.nickName ?? null,
              customerEmail: customer?.email ?? null,
              customerPhone: customer?.phoneNumber ?? null,
              ...(shippingSnapshot ?? {}),
              shippingAddressId: dto.shippingAddressId ?? null,
            },
          });

          for (let i = 0; i < lines.length; i++) {
            const line = lines[i];
            const resolved = resolvedLines[i];
            await tx.inquiryLine.create({
              data: {
                inquiryId: created.inquiryId,
                filterId: line.filterId ?? null,
                productName: resolved.productName,
                model: resolved.model,
                typeName: resolved.typeName,
                quantity: line.quantity ?? 1,
                remarks: line.remarks ?? null,
                sortOrder: line.sortOrder ?? 0,
                createdById: null,
              },
            });
          }

          // 明细行在客户路径里也是"明细写"：合计必须随之重算（P3-6）。
          // 客户填的行无价格 → 派生结果为 null，与"未报价"口径一致。
          await this.pricing.recomputeForInquiry(tx, created.inquiryId);

          return created;
        });
        if (inquiry) {
          return this.projectInquiry(inquiry);
        }
      }
      throw new InternalServerErrorException('INQUIRY_NO_GENERATION_FAILED');
    });
  }

  /**
   * 客户查询本人询价单列表（`createdAt` 降序分页，仅当前客户）。
   */
  async findMyInquiries(
    customerId: string,
    query: QueryInquiryDto,
  ): Promise<PaginationData<InquiryResponseDto>> {
    const where: Record<string, unknown> = { deletedAt: null, customerId };
    const result = await this.paginateWithSort(
      this.prisma.inquiry,
      query,
      where,
      undefined,
    );
    return {
      ...result,
      items: result.items.map((row) => this.projectInquiry(row)),
    };
  }

  /**
   * 客户查询本人询价单详情（含明细行与报价字段）。他人询价单返回 404，
   * 不泄露任何询价信息。
   */
  async findOneForCustomer(
    customerId: string,
    inquiryId: string,
  ): Promise<InquiryDetailResponseDto> {
    const inquiry = await this.prisma.inquiry.findFirst({
      where: { inquiryId, customerId },
      include: INQUIRY_DETAIL_INCLUDE,
    });
    if (!inquiry || inquiry.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    return this.projectInquiryDetail(inquiry);
  }

  /**
   * 客户提交本人的 draft 询价单（draft→submitted，置 `submittedAt`）。
   * 所有权校验失败一律返回 404，不泄露他人询价存在性。
   */
  async submitForCustomer(
    customerId: string,
    inquiryId: string,
  ): Promise<InquiryResponseDto> {
    return this.transitionForCustomer(
      customerId,
      inquiryId,
      INQUIRY_STATUS.SUBMITTED,
    );
  }

  /**
   * 客户取消本人的 draft/submitted 询价单（→cancelled，置 `cancelledAt`，终态）。
   * `quoted`/`expired` 不可取消；所有权校验失败返回 404。
   */
  async cancelForCustomer(
    customerId: string,
    inquiryId: string,
  ): Promise<InquiryResponseDto> {
    return this.transitionForCustomer(
      customerId,
      inquiryId,
      INQUIRY_STATUS.CANCELLED,
    );
  }

  /**
   * 状态流转的**执行接缝**（`atomic-inquiry-status-transition`）。
   *
   * 把「期望的当前状态」作为写入的前置条件，使校验与写入成为**单一操作**：
   * 并发下的失效更新影响 0 行，因此不会写入任何字段 —— `status` 与时间戳
   * 互斥这一不变量由写入语句本身保证，而不是靠"调用方不并发"。
   *
   * - `expectedStatus` 进 `WHERE` 是原子性的**全部依据**；`count !== 1` 即前置条件
   *   失效，**不得**退回「按 `inquiryId` 无条件 `update`」。
   * - 失败归因由本接缝负责（`scope`）：行不存在/已软删/不在 scope 内 → 404；
   *   其余（状态已被并发改变）→ 409。归因与原子性保证是同一件事的两半，
   *   拆到两个调用方就无法在这里测。
   * - 字段映射交给 `buildStatusPatch`（@gvray/core），本接缝不自己拼 `data`。
   *
   * @param client 事务客户端或 PrismaService —— 事务边界由调用方决定
   * @param scope  仅用于失败归因：客户路径传 `{ customerId }`（他人单据视为不存在）
   */
  private async applyStatusTransition(
    client: Prisma.TransactionClient | PrismaService,
    args: {
      inquiryId: string;
      expectedStatus: string;
      newStatus: InquiryStatus;
      now: Date;
      expiresAt?: string | Date | null;
      updatedById?: string | null;
      scope?: { customerId: string };
    },
  ): Promise<InquiryResponseDto> {
    const { inquiryId, expectedStatus, newStatus, now, scope } = args;

    const { count } = await client.inquiry.updateMany({
      where: { inquiryId, status: expectedStatus, deletedAt: null },
      data: buildStatusPatch(newStatus, {
        now,
        expiresAt: args.expiresAt,
        updatedById: args.updatedById,
      }),
    });

    if (count !== 1) {
      // 归因：重读一次即可区分「不可见」与「已被并发改变」。
      const current = await client.inquiry.findFirst({
        where: scope ? { inquiryId, ...scope } : { inquiryId },
      });
      if (!current || current.deletedAt) {
        throw new NotFoundException('INQUIRY_NOT_FOUND');
      }
      throw new ConflictException('INQUIRY_INVALID_STATUS_TRANSITION');
    }

    const updated = await client.inquiry.findUnique({ where: { inquiryId } });
    if (!updated) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    return this.projectInquiry(updated);
  }

  /** 客户侧状态流转：先按 `inquiryId + customerId` 做所有权校验，再校验合法流转。 */
  private async transitionForCustomer(
    customerId: string,
    inquiryId: string,
    newStatus: InquiryStatus,
  ): Promise<InquiryResponseDto> {
    // 前置读取保留：所有权语义（他人单据 → 404，不泄露存在性）
    const existing = await this.prisma.inquiry.findFirst({
      where: { inquiryId, customerId },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    // 快速失败：非法的目标状态在写入前就被拒（不必降级成"写入失败"）
    if (!isValidStatusTransition(existing.status, newStatus)) {
      throw new ConflictException('INQUIRY_INVALID_STATUS_TRANSITION');
    }

    // 执行交给接缝：以刚读到的状态为前置条件 —— 并发失效更新不会写入任何字段。
    //
    // `updatedById: null` 是**显式**写的，不是可以省略的：该字段语义是"最后一次改动的
    // 后台 `User`"，而客户路径根本没有后台操作人。省略这个键（`undefined`）会让
    // `buildStatusPatch` 不并入它、Prisma 因而不改动该列 —— 于是客户 `submit`/`cancel`
    // 之后 `updatedById` 仍指向上一个后台操作人，留下一处**语义错误的审计人**。
    // 口径与 `createForCustomer` 的 `createdById: null` 一致：B2C 自助无后台审计人。
    return this.applyStatusTransition(this.prisma, {
      inquiryId,
      expectedStatus: existing.status,
      newStatus,
      now: new Date(),
      updatedById: null,
      scope: { customerId },
    });
  }

  async findAll(
    query: QueryInquiryDto,
  ): Promise<PaginationData<InquiryResponseDto>> {
    const where: Record<string, unknown> = { deletedAt: null };
    if (query.keyword) {
      where.OR = [
        { inquiryNo: { contains: query.keyword, mode: 'insensitive' } },
        { customerName: { contains: query.keyword, mode: 'insensitive' } },
      ];
    }
    if (query.status) {
      where.status = query.status;
    }
    if (query.customerId) {
      where.customerId = query.customerId;
    }
    if (query.createdById) {
      where.createdById = query.createdById;
    }
    if (query.createdAtStart || query.createdAtEnd) {
      const tzSuffix = this.configService.get<string>('app.tzSuffix', '+08:00');
      const o: { gte?: Date; lte?: Date } = {};
      if (query.createdAtStart) {
        o.gte = startOfDay(query.createdAtStart, tzSuffix);
      }
      if (query.createdAtEnd) {
        o.lte = endOfDay(query.createdAtEnd, tzSuffix);
      }
      where.createdAt = o;
    }

    const result = await this.paginateWithSort(
      this.prisma.inquiry,
      query,
      where,
      undefined,
    );
    return {
      ...result,
      items: result.items.map((row) => this.projectInquiry(row)),
    };
  }

  async findOne(inquiryId: string): Promise<InquiryDetailResponseDto> {
    const inquiry = await this.prisma.inquiry.findUnique({
      where: { inquiryId },
      include: INQUIRY_DETAIL_INCLUDE,
    });
    if (!inquiry || inquiry.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    return this.projectInquiryDetail(inquiry);
  }

  /**
   * 管理端更新（PATCH）。
   *
   * **换址 / 改价 = 新建一张询价单**（W1，design 决策 10）：`UpdateInquiryDto`
   * 已不含 `shippingAddressId` 与 `totalAmount`，因此本方法**不可能**改写
   * 地址引用、地址快照或合计 —— 单据的履约依据在创建时即冻结。
   */
  async update(
    inquiryId: string,
    dto: UpdateInquiryDto,
    updatedById?: string,
  ): Promise<InquiryResponseDto> {
    const existing = await this.prisma.inquiry.findUnique({
      where: { inquiryId },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }

    const { expiresAt, ...rest } = dto;
    const inquiry = await this.prisma.inquiry.update({
      where: { inquiryId },
      data: {
        ...rest,
        updatedById: updatedById ?? null,
        ...(expiresAt !== undefined
          ? { expiresAt: expiresAt ? new Date(expiresAt) : null }
          : {}),
      },
    });
    return this.projectInquiry(inquiry);
  }

  async updateStatus(
    inquiryId: string,
    newStatus: string,
    dto?: UpdateInquiryStatusDto,
    updatedById?: string,
  ): Promise<InquiryResponseDto> {
    const existing = await this.prisma.inquiry.findUnique({
      where: { inquiryId },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    if (!isValidStatusTransition(existing.status, newStatus)) {
      throw new ConflictException('INQUIRY_INVALID_STATUS_TRANSITION');
    }

    // 执行交给接缝。管理端按权限码可见，失败归因无需 scope（一律 409）。
    const result = await this.applyStatusTransition(this.prisma, {
      inquiryId,
      expectedStatus: existing.status,
      newStatus: newStatus as InquiryStatus,
      now: new Date(),
      expiresAt: dto?.expiresAt,
      updatedById: updatedById ?? null,
    });

    // 报价动作的第二个副作用：合计落定（P3-6）。正常情况下明细行写入时已
    // 保持 totalAmount 同步，此处重算是防御性的（例如明细行由旧版本写入）。
    if (newStatus === INQUIRY_STATUS.QUOTED) {
      await this.pricing.recomputeForInquiry(this.prisma, inquiryId);
    }
    return result;
  }

  async remove(inquiryId: string): Promise<void> {
    const existing = await this.prisma.inquiry.findUnique({
      where: { inquiryId },
    });
    if (!existing || existing.deletedAt) {
      throw new NotFoundException('INQUIRY_NOT_FOUND');
    }
    await this.softDelete.softDelete(
      this.prisma.inquiry,
      'inquiryId',
      inquiryId,
    );
  }

  async removeMany(ids: string[]): Promise<void> {
    // 与单条 remove（SoftDeleteService.softDelete）统一走同一 module：
    // 裸 updateMany 与之并存正是"同一域两套软删机制"的分叉形态（P3-2）
    await this.softDelete.softDeleteMany(this.prisma.inquiry, 'inquiryId', ids);
  }
}
