import { Module } from '@nestjs/common';
import { ClinicaEmpleadosController } from './clinica_empleados.controller';
import { ClinicaEmpleadosService } from './clinica_empleados.service';

@Module({
  controllers: [ClinicaEmpleadosController],
  providers: [ClinicaEmpleadosService],
})
export class ClinicaEmpleadosModule {}
