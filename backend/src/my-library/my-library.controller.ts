import {
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { Messages } from '../common/messages';
import { Role } from '../generated/prisma/client';
import { ExtensionDto } from './dto/extension.dto';
import { MyLoanDto } from './dto/my-loan.dto';
import { MyReservationItemDto } from './dto/my-reservation-item.dto';
import { MySummaryDto } from './dto/my-summary.dto';
import { MyLibraryService } from './my-library.service';

// neveljaven id se obnaša kot neobstoječa izposoja
const loanIdPipe = new ParseUUIDPipe({
  exceptionFactory: () => new NotFoundException(Messages.loans.notFound),
});

@ApiTags('me')
@ApiBearerAuth()
@ApiUnauthorizedResponse({ description: 'Missing or invalid token' })
@ApiNotFoundResponse({ description: 'The caller is not a reader' })
@Roles(Role.READER)
@Controller('me')
export class MyLibraryController {
  constructor(private readonly myLibrary: MyLibraryService) {}

  @Get('loans')
  @ApiOperation({
    summary:
      'Active loans of the signed-in reader with days left, overdue state and running fine, ordered by due date',
  })
  @ApiOkResponse({ type: [MyLoanDto] })
  loans(@CurrentUser() user: AuthUser): Promise<MyLoanDto[]> {
    return this.myLibrary.loans(user.id);
  }

  @Post('loans/:id/extend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary:
      'Extend an own active loan: move the due date by extension_days from the current due date (US-08)',
  })
  @ApiOkResponse({ type: ExtensionDto })
  @ApiNotFoundResponse({
    description:
      'Loan does not exist, belongs to another member or is returned, or the caller is not a reader',
  })
  @ApiConflictResponse({
    description:
      'Loan is overdue, has max_extensions extensions, or the title has a waiting reservation of another reader',
  })
  extend(
    @Param('id', loanIdPipe) id: string,
    @CurrentUser() user: AuthUser,
  ): Promise<ExtensionDto> {
    return this.myLibrary.extend(user.id, id);
  }

  @Get('reservations')
  @ApiOperation({
    summary:
      'Active reservations of the signed-in reader with queue position (WAITING) or pickup deadline (READY), newest first',
  })
  @ApiOkResponse({ type: [MyReservationItemDto] })
  reservations(@CurrentUser() user: AuthUser): Promise<MyReservationItemDto[]> {
    return this.myLibrary.reservations(user.id);
  }

  @Get('summary')
  @ApiOperation({
    summary:
      'Loan and reservation counts with limits, unpaid fine and whether borrowing is blocked by it',
  })
  @ApiOkResponse({ type: MySummaryDto })
  summary(@CurrentUser() user: AuthUser): Promise<MySummaryDto> {
    return this.myLibrary.summary(user.id);
  }
}
