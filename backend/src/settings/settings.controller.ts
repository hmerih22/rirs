import { Body, Controller, Get, Put } from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Roles } from '../common/decorators/roles.decorator';
import { Role } from '../generated/prisma/client';
import { SettingValuesDto } from './dto/setting-values.dto';
import { UpdateSettingsResultDto } from './dto/update-settings-result.dto';
import { SettingsService } from './settings.service';

// US-15: samo administrator, drugim vlogam RolesGuard vrne 404 (AC5)
@ApiTags('settings')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
@ApiNotFoundResponse({ description: 'The caller is not an admin' })
@Roles(Role.ADMIN)
@Controller('settings')
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @ApiOperation({ summary: 'Current loan and reservation rules (admin only)' })
  @ApiOkResponse({ type: SettingValuesDto })
  get(): Promise<SettingValuesDto> {
    return this.settings.values();
  }

  @Put()
  @ApiOperation({
    summary:
      'Replace all loan and reservation rules; invalid values save nothing',
  })
  @ApiOkResponse({ type: UpdateSettingsResultDto })
  @ApiBadRequestResponse({ description: 'Invalid values, errors per field' })
  update(@Body() dto: SettingValuesDto): Promise<UpdateSettingsResultDto> {
    return this.settings.update(dto);
  }
}
