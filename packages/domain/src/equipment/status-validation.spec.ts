import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { CreateBrandDto } from './brands/dto/create-brand.dto';
import { QueryBrandDto } from './brands/dto/query-brand.dto';
import { CreateCatalogDto } from './catalogs/dto/create-catalog.dto';
import { QueryCatalogDto } from './catalogs/dto/query-catalog.dto';
import { CreateFilterTypeDto } from './filter-types/dto/create-filter-type.dto';
import { QueryFilterTypeDto } from './filter-types/dto/query-filter-type.dto';
import { CreateFilterDto } from './filters/dto/create-filter.dto';
import { QueryFilterDto } from './filters/dto/query-filter.dto';
import { CreateEquipmentDto } from './equipment/dto/create-equipment.dto';
import { QueryEquipmentDto } from './equipment/dto/query-equipment.dto';
import { UpdateEquipmentDto } from './equipment/dto/update-equipment.dto';

/**
 * status 是运营端的启用/禁用开关，写入与查询都必须限定在枚举内——
 * 此前仅 `@IsString()`，任意字符串都能落库并参与可见性判断。
 */
describe('equipment status 枚举校验（create / query / update）', () => {
  const createCases: Array<[string, new () => object]> = [
    ['CreateBrandDto', CreateBrandDto],
    ['CreateCatalogDto', CreateCatalogDto],
    ['CreateFilterTypeDto', CreateFilterTypeDto],
    ['CreateFilterDto', CreateFilterDto],
    ['CreateEquipmentDto', CreateEquipmentDto],
  ];

  const queryCases: Array<[string, new () => object]> = [
    ['QueryBrandDto', QueryBrandDto],
    ['QueryCatalogDto', QueryCatalogDto],
    ['QueryFilterTypeDto', QueryFilterTypeDto],
    ['QueryFilterDto', QueryFilterDto],
    ['QueryEquipmentDto', QueryEquipmentDto],
  ];

  const basePayload: Record<string, unknown> = {
    name: 'x',
    code: 'x',
    model: 'x',
    typeName: 'x',
  };

  const errorsOf = async (
    cls: new () => object,
    payload: Record<string, unknown>,
  ) => {
    const dto = plainToInstance(cls, payload);
    return validate(dto);
  };

  it.each(createCases)('%s：enabled/disabled 通过', async (_name, cls) => {
    for (const status of ['enabled', 'disabled']) {
      const errors = await errorsOf(cls, { ...basePayload, status });
      expect(errors).toHaveLength(0);
    }
  });

  it.each(createCases)('%s：枚举外取值被拒绝', async (_name, cls) => {
    const errors = await errorsOf(cls, { ...basePayload, status: 'unknown' });
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it.each(queryCases)('%s：enabled/disabled 通过', async (_name, cls) => {
    for (const status of ['enabled', 'disabled']) {
      const errors = await errorsOf(cls, { status });
      expect(errors).toHaveLength(0);
    }
  });

  it.each(queryCases)('%s：枚举外取值被拒绝', async (_name, cls) => {
    const errors = await errorsOf(cls, { status: 'unknown' });
    expect(errors.some((e) => e.property === 'status')).toBe(true);
  });

  it('UpdateEquipmentDto 继承枚举约束', async () => {
    const ok = await errorsOf(UpdateEquipmentDto, { status: 'disabled' });
    expect(ok).toHaveLength(0);
    const bad = await errorsOf(UpdateEquipmentDto, { status: 'unknown' });
    expect(bad.some((e) => e.property === 'status')).toBe(true);
  });
});
