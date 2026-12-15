import { Module } from '@nestjs/common';
import { CitasService } from './citas.service';
import { CitasController } from './citas.controller';
// El módulo agrupa el CRUD, las propuestas de cambio y la lista de espera.
@Module({ providers: [CitasService], controllers: [CitasController] })
export class CitasModule {}
