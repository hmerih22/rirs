import { ApiProperty } from '@nestjs/swagger';
import { Transform, TransformFnParams } from 'class-transformer';
import { IsString } from 'class-validator';
import { Messages } from '../../common/messages';
import type { SettingValues } from '../setting-values';

// število sprejme tudi kot niz; preverjanje vrste je v SettingsService (US-15 AC2)
const asString = ({ value }: TransformFnParams): unknown =>
  typeof value === 'number' ? String(value) : value;

const required = { message: Messages.settings.required };

export class SettingValuesDto implements SettingValues {
  @ApiProperty({ description: 'Rok izposoje (dni)', example: '21' })
  @Transform(asString)
  @IsString(required)
  loanPeriodDays: string;

  @ApiProperty({ description: 'Zamudnina na dan (€)', example: '0.10' })
  @Transform(asString)
  @IsString(required)
  finePerDay: string;

  @ApiProperty({ description: 'Največ aktivnih izposoj', example: '5' })
  @Transform(asString)
  @IsString(required)
  maxActiveLoans: string;

  @ApiProperty({
    description: 'Meja zamudnine za zavrnitev izposoje (€)',
    example: '5.00',
  })
  @Transform(asString)
  @IsString(required)
  fineLimit: string;

  @ApiProperty({ description: 'Največ podaljšanj (1 ali 2)', example: '2' })
  @Transform(asString)
  @IsString(required)
  maxExtensions: string;

  @ApiProperty({ description: 'Dni podaljšanja', example: '7' })
  @Transform(asString)
  @IsString(required)
  extensionDays: string;

  @ApiProperty({ description: 'Rok prevzema rezervacije (dni)', example: '3' })
  @Transform(asString)
  @IsString(required)
  pickupDays: string;

  @ApiProperty({ description: 'Največ aktivnih rezervacij', example: '3' })
  @Transform(asString)
  @IsString(required)
  maxActiveReservations: string;
}
