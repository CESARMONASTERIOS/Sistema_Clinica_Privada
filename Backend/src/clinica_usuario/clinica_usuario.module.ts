import { Module } from '@nestjs/common';
import { ClinicaUsuarioController } from './clinica_usuario.controller';
import { ClinicaUsuarioService } from './clinica_usuario.service';

import { CorreoService } from './correo.service';
import { RecuperacionController } from './recuperacion.controller';
import { RecuperacionService } from './recuperacion.service';

// Reutiliza el módulo original de acceso y su conexión con PostgreSQL.
@Module({
  controllers: [ClinicaUsuarioController, RecuperacionController],
  providers: [ClinicaUsuarioService, RecuperacionService, CorreoService],
})
export class ClinicaUsuarioModule {}