import { ApiProperty } from '@nestjs/swagger';
import { SETTING_FIELDS } from '../setting-values';
import type { SettingField } from '../setting-values';
import { SettingValuesDto } from './setting-values.dto';

export class SettingChangeDto {
  @ApiProperty({
    enum: SETTING_FIELDS.map(({ field }) => field),
    example: 'loanPeriodDays',
  })
  field: SettingField;

  @ApiProperty({ example: '21' })
  previous: string;

  @ApiProperty({ example: '30' })
  current: string;
}

export class UpdateSettingsResultDto {
  @ApiProperty({ example: 'Pravila so shranjena.' })
  message: string;

  @ApiProperty({ type: SettingValuesDto })
  values: SettingValuesDto;

  @ApiProperty({
    type: [SettingChangeDto],
    description: 'Only rules whose value changed (US-15 AC4)',
  })
  changes: SettingChangeDto[];
}
