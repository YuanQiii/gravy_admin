/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access */
import { getSchemaPath } from '@nestjs/swagger';
import {
  BrandResponseDto,
  CatalogResponseDto,
  EquipmentResponseDto,
  FilterResponseDto,
  FilterTypeResponseDto,
} from '@gvray/domain';
import { ApiEquipmentPaginatedResponse } from './equipment-paginated-response.decorator';

/**
 * Swagger 分页 schema 的契约断言：文档描述必须与
 * `ResponseUtil.paginated` 的 `{ items, total, page, pageSize }` 一致，
 * 不改变运行时的分页结构。
 */
describe('ApiEquipmentPaginatedResponse', () => {
  const models = [
    EquipmentResponseDto,
    FilterResponseDto,
    BrandResponseDto,
    CatalogResponseDto,
    FilterTypeResponseDto,
  ];

  it.each(models.map((model) => [model.name, model]))(
    '%s：swagger 200 schema 为分页包装且 items 指向模型',
    (_name, model) => {
      class Dummy {
        list(this: void) {}
      }
      // 装饰器在方法上生效（与 controller 用法一致）
      ApiEquipmentPaginatedResponse(model, '列表成功')(
        Dummy.prototype,
        'list',
        Object.getOwnPropertyDescriptor(Dummy.prototype, 'list'),
      );

      const response = Reflect.getMetadata(
        'swagger/apiResponse',
        Dummy.prototype.list,
      ) as Record<string, any>;
      const schema = response['200'].schema;

      expect(response['200'].description).toBe('列表成功');
      expect(schema.type).toBe('object');
      expect(schema.properties.items.type).toBe('array');
      expect(schema.properties.items.items.$ref).toBe(getSchemaPath(model));
      expect(schema.properties.total.type).toBe('integer');
      expect(schema.properties.page.type).toBe('integer');
      expect(schema.properties.pageSize.type).toBe('integer');

      // 方法装饰器场景下 @nestjs/swagger 将 apiExtraModels 挂在 descriptor.value
      const extraModels = Reflect.getMetadata(
        'swagger/apiExtraModels',
        Dummy.prototype.list,
      );
      expect(extraModels).toContain(model);
    },
  );
});
