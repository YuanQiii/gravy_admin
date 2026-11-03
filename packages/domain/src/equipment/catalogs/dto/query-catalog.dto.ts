import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, IsIn } from 'class-validator';
import { PaginationSortDto } from '@gvray/core';
import { SortWhitelist } from '@gvray/core';


@SortWhitelist(['sortOrder', 'name', 'createdAt', 'updatedAt'])
export class QueryCatalogDto extends PaginationSortDto {
  @ApiPropertyOptional({ description: '目录名称（模糊）' })
  @IsOptional()
  @IsString()
  name?: string;

  @ApiPropertyOptional({ description: '目录编码' })
  @IsOptional()
  @IsString()
  code?: string;

  @ApiPropertyOptional({
    description: '状态：enabled-启用, disabled-禁用',
    example: 'enabled',
  })
  @IsOptional()
  @IsString()
  @IsIn(['enabled', 'disabled'])
  status?: string;
}
