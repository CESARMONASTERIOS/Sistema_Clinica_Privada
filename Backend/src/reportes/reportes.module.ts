import { Module } from '@nestjs/common';
import { ReportesController } from './reportes.controller';
import { ReportesService } from './reportes.service';
// Reúne estadísticas, documentos y log de acceso.
@Module({ controllers: [ReportesController], providers: [ReportesService] })
export class ReportesModule {}
