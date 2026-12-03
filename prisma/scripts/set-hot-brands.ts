import { PrismaClient } from '@prisma/client';

/**
 * 热门品牌重设脚本 —— 依据外部权威榜单与库内真实品牌求交集，写入
 * equipment_brands.isHot / hotOrder。
 *
 * 选取依据（2026-09-28）：KHL《International Construction》2025 Yellow Table
 * 全球工程机械制造商 50 强（https://www.equipmentworld.com/market-pulse/article/
 * 15827092/worlds-largest-construction-equipment-manufacturers-in-2025），
 * 按榜单名次取库内存在（enabled、未删、同名或可明确定位）的品牌，默认 30 个。
 * 榜单 #4 XCMG、#13 ZOOMLION、#19 CNH、#27 FAYAT 在库内不存在，跳过；
 * 榜单公司名与库内品牌名的映射（在条目注释标注）：
 *   #11 Doosan Bobcat → BOBCAT、#14 Metso Outotec → METSO、
 *   #15 Oshkosh/JLG → JLG、#21 HD Hyundai Infracore → DOOSAN INFRACORE SHANDONG、
 *   #25 HD Hyundai Construction Equipment → HYUNDAI、#32 Hiab → HIAB FOCO。
 *
 * 写入语义（与 mall GET /brands/hot 的 rankHotBrands 排序不变量对齐）：
 * 1. 全量复位：isHot=true → false，hotOrder 非 NULL → NULL（幂等，可重跑）；
 * 2. 按下方名单顺序写 isHot=true、hotOrder=1..N（运营标记段显式钉序，
 *    避免 189 路设备数并列导致的随机排序）。
 *
 * 用法：
 *   ts-node prisma/scripts/set-hot-brands.ts            # dry-run（默认，只打印计划）
 *   ts-node prisma/scripts/set-hot-brands.ts --apply    # 事务内真实写入
 *   ts-node prisma/scripts/set-hot-brands.ts --limit 8 --apply
 */

const prisma = new PrismaClient();

/** 名单来源：KHL Yellow Table 2025 榜单名次（company → 库内品牌的映射见文件头注释）。 */
const HOT_BRAND_SOURCES: ReadonlyArray<{
  name: string;
  yellowTableRank: number;
}> = [
  { name: 'CATERPILLAR', yellowTableRank: 1 },
  { name: 'KOMATSU', yellowTableRank: 2 },
  { name: 'JOHN DEERE', yellowTableRank: 3 },
  // #4 XCMG 库内不存在
  { name: 'LIEBHERR', yellowTableRank: 5 },
  { name: 'SANY', yellowTableRank: 6 },
  { name: 'HITACHI', yellowTableRank: 7 },
  { name: 'VOLVO', yellowTableRank: 8 },
  { name: 'JCB', yellowTableRank: 9 },
  { name: 'SANDVIK', yellowTableRank: 10 },
  { name: 'BOBCAT', yellowTableRank: 11 }, // Doosan Bobcat → 品牌名 Bobcat
  { name: 'EPIROC', yellowTableRank: 12 },
  // #13 ZOOMLION 库内不存在
  { name: 'METSO', yellowTableRank: 14 }, // Metso Outotec → METSO
  { name: 'JLG', yellowTableRank: 15 }, // Oshkosh/JLG → 高空作业品牌 JLG
  { name: 'TEREX', yellowTableRank: 16 },
  { name: 'KUBOTA', yellowTableRank: 17 },
  { name: 'LIUGONG', yellowTableRank: 18 },
  // #19 CNH 库内不存在
  { name: 'KOBELCO', yellowTableRank: 20 },
  { name: 'DOOSAN INFRACORE SHANDONG', yellowTableRank: 21 }, // HD Hyundai Infracore
  { name: 'MANITOU', yellowTableRank: 22 },
  { name: 'SUMITOMO', yellowTableRank: 23 },
  { name: 'PALFINGER', yellowTableRank: 24 },
  { name: 'HYUNDAI', yellowTableRank: 25 }, // HD Hyundai Construction Equipment
  { name: 'WACKER NEUSON', yellowTableRank: 26 },
  // #27 FAYAT 库内不存在
  { name: 'MANITOWOC', yellowTableRank: 28 },
  { name: 'SHANTUI', yellowTableRank: 29 },
  { name: 'TADANO', yellowTableRank: 30 },
  { name: 'LGMG', yellowTableRank: 31 },
  { name: 'HIAB FOCO', yellowTableRank: 32 }, // Hiab → 库内存合资名 HIAB FOCO
  { name: 'TAKEUCHI', yellowTableRank: 33 },
  { name: 'LONKING', yellowTableRank: 34 },
];

function parseArgs(): { apply: boolean; limit: number } {
  const apply = process.argv.includes('--apply');
  const limitIdx = process.argv.indexOf('--limit');
  const limit =
    limitIdx > -1
      ? Number(process.argv[limitIdx + 1])
      : HOT_BRAND_SOURCES.length;
  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > HOT_BRAND_SOURCES.length
  ) {
    throw new Error(
      `--limit 必须是 1..${HOT_BRAND_SOURCES.length} 的整数，收到：${process.argv[limitIdx + 1]}`,
    );
  }
  return { apply, limit };
}

async function main() {
  const { apply, limit } = parseArgs();
  const picked = HOT_BRAND_SOURCES.slice(0, limit);

  console.log(
    `=== 热门品牌重设（${apply ? 'APPLY' : 'DRY-RUN'}，limit=${limit}）===`,
  );

  // 1. 校验名单：每个品牌必须存在、未删、enabled
  const resolved: Array<{
    brandId: string;
    name: string;
    yellowTableRank: number;
    enabledCount: number;
  }> = [];
  for (const src of picked) {
    const brand = await prisma.equipmentBrand.findFirst({
      where: { name: src.name, deletedAt: null },
      select: { brandId: true, name: true, status: true },
    });
    if (!brand || brand.status !== 'enabled') {
      throw new Error(`品牌不存在或未启用：${src.name}（请核对库内写法）`);
    }
    const enabledCount = await prisma.equipment.count({
      where: { brandId: brand.brandId, deletedAt: null, status: 'enabled' },
    });
    resolved.push({
      brandId: brand.brandId,
      name: brand.name,
      yellowTableRank: src.yellowTableRank,
      enabledCount,
    });
  }

  // 2. 打印当前状态
  const currentHot = await prisma.equipmentBrand.findMany({
    where: {
      deletedAt: null,
      OR: [{ isHot: true }, { hotOrder: { not: null } }],
    },
    select: { name: true, isHot: true, hotOrder: true },
    orderBy: [{ hotOrder: 'asc' }],
  });
  console.log('\n当前带热门标记/hotOrder 的品牌（将被全量复位）:');
  if (currentHot.length === 0) console.log('  （无）');
  for (const b of currentHot) {
    console.log(
      `  - ${b.name} | isHot=${b.isHot} | hotOrder=${b.hotOrder ?? '-'}`,
    );
  }

  console.log('\n计划写入（hotOrder 即展示顺序）:');
  resolved.forEach((b, i) => {
    console.log(
      `  ${i + 1}. ${b.name}（Yellow Table #${b.yellowTableRank}，生效设备 ${b.enabledCount} 台）→ isHot=true, hotOrder=${i + 1}`,
    );
  });

  if (!apply) {
    console.log('\nDRY-RUN 结束，未写库。确认无误后加 --apply 执行。');
    return;
  }

  // 3. 事务写入：全量复位 → 按名单写入
  await prisma.$transaction(async (tx) => {
    const reset = await tx.equipmentBrand.updateMany({
      where: { OR: [{ isHot: true }, { hotOrder: { not: null } }] },
      data: { isHot: false, hotOrder: null },
    });
    console.log(`\n已复位 ${reset.count} 个品牌的热门标记/hotOrder`);

    for (const [i, b] of resolved.entries()) {
      await tx.equipmentBrand.update({
        where: { brandId: b.brandId },
        data: { isHot: true, hotOrder: i + 1 },
      });
    }
  });

  // 4. 复核
  const after = await prisma.equipmentBrand.findMany({
    where: { deletedAt: null, isHot: true },
    select: { name: true, hotOrder: true },
    orderBy: [{ hotOrder: 'asc' }],
  });
  console.log('\n写入后热门品牌（isHot=true，按 hotOrder）:');
  for (const b of after) {
    console.log(`  ${b.hotOrder}. ${b.name}`);
  }
  console.log(`\n完成：共 ${after.length} 个热门品牌。`);
}

main()
  .catch((e) => {
    console.error('执行失败：', e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
