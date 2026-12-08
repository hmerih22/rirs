import { ApiProperty } from '@nestjs/swagger';
import { formatSlDate, fromDbDate } from '../../common/dates';
import { Messages } from '../../common/messages';

export class ExtensionDto {
  @ApiProperty({ format: 'uuid' })
  id: string;

  @ApiProperty({
    format: 'date',
    description: 'New due date',
    example: '2026-10-27',
  })
  dueDate: string;

  @ApiProperty({ description: 'Extensions after this one', example: 1 })
  extensionCount: number;

  @ApiProperty({ description: 'Setting max_extensions', example: 2 })
  maxExtensions: number;

  @ApiProperty({ example: 'Izposoja je podaljšana do 27. 10. 2026.' })
  message: string;

  static from(
    loan: { id: string; dueDate: Date; extensionCount: number },
    maxExtensions: number,
  ): ExtensionDto {
    const dueDate = fromDbDate(loan.dueDate);
    return {
      id: loan.id,
      dueDate,
      extensionCount: loan.extensionCount,
      maxExtensions,
      message: Messages.extensions.extended(formatSlDate(dueDate)),
    };
  }
}
