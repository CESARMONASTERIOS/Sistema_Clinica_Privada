import { Module } from '@nestjs/common';
import { GestionController } from './gestion.controller';
import { GestionService } from './gestion.service';
// Recursos físicos, avisos y aprobaciones del personal.
@Module({ controllers: [GestionController], providers: [GestionService] })
export class GestionModule {}
