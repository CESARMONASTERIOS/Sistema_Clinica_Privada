import { Module, Controller, Get, Inject } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import type { Pool } from 'pg';
import { BaseDeDatosModule, BASEDEDATOS } from './basededatos/basededatos.module';
import { Publico, Seguridad } from './clinica_usuario/seguridad';
import { ClinicaUsuarioModule } from './clinica_usuario/clinica_usuario.module';
import { ClinicaEmpleadosModule } from './clinica_empleados/clinica_empleados.module';
import { CitasModule } from './citas/citas.module';
import { GestionModule } from './gestion/gestion.module';
import { ReportesModule } from './reportes/reportes.module';
@Controller('salud')
class Salud {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  @Publico() @Get() async ver() {
    await this.db.query('SELECT 1');
    return { estado: 'ok' };
  }
}
// AppModule conecta toda la aplicacion. El guard de Seguridad protege los modulos
// por defecto; solo las rutas marcadas con @Publico pueden abrirse sin cookie.
@Module({
  imports: [
    BaseDeDatosModule,
    ClinicaUsuarioModule,
    ClinicaEmpleadosModule,
    CitasModule,
    GestionModule,
    ReportesModule,
  ],
  controllers: [Salud],
  providers: [{ provide: APP_GUARD, useClass: Seguridad }],
})
export class AppModule {}
