import { ApiProperty } from '@nestjs/swagger';
import {
  IsArray,
  ArrayNotEmpty,
  ArrayMaxSize,
  IsString,
} from 'class-validator';

export class AttachFiltersDto {
  @ApiProperty({
    description: '待挂载的滤清器ID列表（filterId UUID）',
    type: [String],
  })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  filterIds: string[];
}
