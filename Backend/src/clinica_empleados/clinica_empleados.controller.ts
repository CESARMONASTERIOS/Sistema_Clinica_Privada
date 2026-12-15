import { Controller, Get, Post, Patch, Body, Req, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiCookieAuth } from '@nestjs/swagger';
import type { Peticion } from '../comun';
import { ClinicaEmpleadosService } from './clinica_empleados.service';
import { CreatePersonaDto, UpdatePersonaDto } from './dto/create-persona.dto';
// Catálogos diferentes para el directorio interno y el selector de médicos del paciente.
@ApiTags('Personas')
@ApiCookieAuth('sesion')
@Controller('personas')
export class ClinicaEmpleadosController {
  constructor(private s: ClinicaEmpleadosService) {}
  @Get('medicos') medicos() {
    return this.s.medicos();
  }
  @Get('pacientes') pacientes(@Req() r: Peticion) {
    return this.s.pacientes(r);
  }
  @Get() todos(@Req() r: Peticion) {
    return this.s.todos(r);
  }
  @Post() crear(@Body() d: CreatePersonaDto, @Req() r: Peticion) {
    return this.s.crear(d, r);
  }
  @Patch(':id') editar(
    @Param('id', ParseIntPipe) id: number,
    @Body() d: UpdatePersonaDto,
    @Req() r: Peticion,
  ) {
    return this.s.editar(id, d, r);
  }
}
