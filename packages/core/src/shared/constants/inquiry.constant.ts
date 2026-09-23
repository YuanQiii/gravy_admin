/**
 * 询价单域常量
 * 枚举值统一使用小写，匹配项目 status 风格（源库大写枚举值迁移时转小写）
 */

// ==================== 询价单状态 ====================
export const INQUIRY_STATUS = {
  DRAFT: 'draft',
  SUBMITTED: 'submitted',
  QUOTED: 'quoted',
  EXPIRED: 'expired',
  CANCELLED: 'cancelled',
} as const;

export type InquiryStatus =
  (typeof INQUIRY_STATUS)[keyof typeof INQUIRY_STATUS];

export const INQUIRY_STATUS_VALUES = Object.values(INQUIRY_STATUS);

// ==================== 状态流转矩阵 ====================
// key: 当前状态，value: 合法的下一状态集合
//
// 本表与下面的 `buildStatusPatch` 共同构成「状态流转」这一个 module 的两半：
// 这里回答"哪些流转合法"，那里回答"流转要写哪些字段"。历史上二者分居两处、
// 且字段映射由两个调用方各写一遍，直接导致「状态与时间戳互斥」的非法态无人负责。
export const INQUIRY_STATUS_TRANSITIONS: Record<
  InquiryStatus,
  InquiryStatus[]
> = {
  [INQUIRY_STATUS.DRAFT]: [
    INQUIRY_STATUS.SUBMITTED,
    INQUIRY_STATUS.CANCELLED,
  ],
  [INQUIRY_STATUS.SUBMITTED]: [
    INQUIRY_STATUS.QUOTED,
    INQUIRY_STATUS.CANCELLED,
  ],
  [INQUIRY_STATUS.QUOTED]: [INQUIRY_STATUS.EXPIRED],
  [INQUIRY_STATUS.EXPIRED]: [],
  [INQUIRY_STATUS.CANCELLED]: [],
};

/**
 * 校验状态流转是否合法
 * @param from 当前状态
 * @param to 目标状态
 * @returns 是否允许流转
 */
export function isValidStatusTransition(from: string, to: string): boolean {
  const allowed = INQUIRY_STATUS_TRANSITIONS[from as InquiryStatus];
  return !!allowed && allowed.includes(to as InquiryStatus);
}

/**
 * 状态 → 时间戳字段的唯一映射。
 *
 * **不变量（准确表述）**：一次流转只写"目标状态的那一个"时间戳，且不得让时间戳与状态
 * 矛盾 —— `submitted` 不得带 `cancelledAt`、`cancelled` 不得带 `quotedAt`。
 * 反过来**是合法的**：先提交后取消的单据同时保留 `submittedAt` 与 `cancelledAt`。
 * 时间戳记录的是**事件历史**（客户确实提交过、我们没报价就黄了），不是当前状态的镜像，
 * 因此取消**不清空** `submittedAt`（2026-09-23 定案，见 ADR 0014 补充决定）。
 *
 * - `submitted` → `submittedAt = now`
 * - `quoted`    → `quotedAt = now`，并在给了 `expiresAt` 时一并写入
 * - `cancelled` → `cancelledAt = now`
 * - `expired` / `draft` → 不产生新时间戳
 *
 * `expiresAt` 只在 `quoted` 且传了值时才写（不传表示"不改动"，而不是"清空"）；
 * `updatedById` 只在**非 undefined** 时并入（`null` 是合法值，表示清空操作人）。
 * 客户侧流转（`InquiriesService.transitionForCustomer`）传的正是 `null` —— 该字段
 * 指后台 `User`，客户路径没有后台操作人；调用方必须显式传，靠"省略"会保持陈旧值。
 *
 * **不要把它内联回调用方**：状态与时间戳分家正是本仓曾经的缺陷形态
 * （并发 submit × cancel 可写出 `status = submitted ∧ cancelledAt ≠ null`）。
 */
export function buildStatusPatch(
  toStatus: InquiryStatus,
  ctx: {
    now: Date;
    expiresAt?: string | Date | null;
    updatedById?: string | null;
  },
): {
  status: InquiryStatus;
  submittedAt?: Date;
  quotedAt?: Date;
  cancelledAt?: Date;
  expiresAt?: Date;
  updatedById?: string | null;
} {
  const { now, expiresAt, updatedById } = ctx;
  return {
    status: toStatus,
    ...(toStatus === INQUIRY_STATUS.SUBMITTED ? { submittedAt: now } : {}),
    ...(toStatus === INQUIRY_STATUS.QUOTED
      ? {
          quotedAt: now,
          ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
        }
      : {}),
    ...(toStatus === INQUIRY_STATUS.CANCELLED ? { cancelledAt: now } : {}),
    ...(updatedById !== undefined ? { updatedById } : {}),
  };
}

/**
 * 报价是否已过期（**派生展示态**，只读判定，不落库）。
 *
 * 过期语义的唯一真值来源（resolve-inquiry-expiry-semantics 审查采纳 C1）：
 * 投影层据此计算响应的 `isExpired`，任何写路径不得据此改写 `status` ——
 * `quoted → expired` 只能由后台人工流转抵达（与 `INQUIRY_STATUS_TRANSITIONS`
 * 同一份真值）。
 *
 * 判定：非 quoted → false（未报价 / 已提交 / 已取消 / 已过期都谈不上"过期"）；
 * quoted + 无 expiresAt → false（永久报价，运营未填期限时合法）；
 * 仅 quoted 且 expiresAt < now → true。
 */
export function isInquiryExpired(
  row: { status: string; expiresAt: Date | string | null },
  now: Date = new Date(),
): boolean {
  if (row.status !== INQUIRY_STATUS.QUOTED) return false;
  if (!row.expiresAt) return false;
  return new Date(row.expiresAt).getTime() < now.getTime();
}

// ==================== 询价单编号生成 ====================
/** 编号前缀：格式为 `{INQUIRY_NO_PREFIX}{YYYYMM}-{6位随机后缀}`，如 `INQ202608-481920`。 */
export const INQUIRY_NO_PREFIX = 'INQ';

/**
 * 随机后缀的位宽（零填充）。
 *
 * 后缀是**不透明随机值**，不是序号。做到"看不出第几单"就是全部目标：`-000001`
 * 会让客户以为该月只有一单，这是真实发生过的观感问题。
 *
 * 因此：**没有任何代码有权从后缀反推顺序**，也不要为了让"排序好看"给它加语义。
 * 唯一性由 `inquiryNo` 的唯一约束 + 保存点重试保证（见
 * `InquiriesService.nextInquiryNo` / `writeInSavepoint`），不再靠"读上一个号再加一"。
 *
 * 域 = 10^6：同月最多 999999 个不同后缀。碰撞由重试兜底，期望重试次数 ≈ N²/(2·10⁶)
 * （N = 月单量）——N=10³ 约 0.5 次/月、N=10⁴ 约 50 次/月、N=10⁵ 时逼近重试上限。
 * 月单量升到 10⁵ 量级时按 ADR 0018 的触发条件重开（届时改为域内双射置换）。
 */
export const INQUIRY_NO_SUFFIX_LENGTH = 6;

/** 后缀取值下界：排除全零（`-000000` 观感上像占位符，也让"未生成"与"已生成"可辨别）。 */
export const INQUIRY_NO_SUFFIX_MIN = 1;

/** 后缀取值上界（含），由位宽推导——改位宽时域自动跟随。 */
export const INQUIRY_NO_SUFFIX_MAX = 10 ** INQUIRY_NO_SUFFIX_LENGTH - 1;
