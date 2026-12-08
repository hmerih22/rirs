import { Module } from '@nestjs/common';
import { FinesModule } from '../fines/fines.module';
import { MembersModule } from '../members/members.module';
import { ReservationsModule } from '../reservations/reservations.module';
import { ExtensionPolicy } from './extension-policy';
import { MyLibraryController } from './my-library.controller';
import { MyLibraryService } from './my-library.service';

@Module({
  imports: [FinesModule, MembersModule, ReservationsModule],
  controllers: [MyLibraryController],
  providers: [MyLibraryService, ExtensionPolicy],
})
export class MyLibraryModule {}
