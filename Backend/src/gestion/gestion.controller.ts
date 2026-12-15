import { Body, Controller, Get, Post, Patch, Req, Param, ParseIntPipe } from '@nestjs/common';
import { ApiTags, ApiCookieAuth } from '@nestjs/swagger';
import { GestionService } from './gestion.service';
import type { Peticion } from '../comun';
import {
  AusenciaDto,
  SolicitarHorarioDto,
  DecisionDto,
  CrearEspacioDto,
  HabilitarDto,
  InternarDto,
  AsignarDto,
  IncidenteDto,
} from './dto/gestion.dto';
// Cada operación delega la autorización y las reglas de negocio al servicio.
@ApiTags('Operación de la clínica')
@ApiCookieAuth('sesion')
@Controller('gestion')
export class GestionController {
  constructor(private s: GestionService) {}
  @Get('horarios/:id') horarios(@Param('id', ParseIntPipe) i: number, @Req() r: Peticion) {
    return this.s.horarios(i, r);
  }
  @Post('horarios/:id') horario(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: SolicitarHorarioDto,
    @Req() r: Peticion,
  ) {
    return this.s.horario(i, d, r);
  }
  @Get('solicitudes') solicitudes(@Req() r: Peticion) {
    return this.s.solicitudes(r);
  }
  @Post('ausencias') ausencia(@Body() d: AusenciaDto, @Req() r: Peticion) {
    return this.s.ausencia(d, r);
  }
  @Patch('solicitudes/:id') decidir(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: DecisionDto,
    @Req() r: Peticion,
  ) {
    return this.s.decidir(i, d, r);
  }
  @Get('espacios') espacios(@Req() r: Peticion) {
    return this.s.espacios(r);
  }
  @Post('espacios') crear(@Body() d: CrearEspacioDto, @Req() r: Peticion) {
    return this.s.crearEspacio(d, r);
  }
  @Patch('espacios/:id') habilitar(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: HabilitarDto,
    @Req() r: Peticion,
  ) {
    return this.s.habilitar(i, d.habilitado, r);
  }
  @Get('internaciones') internaciones(@Req() r: Peticion) {
    return this.s.internaciones(r);
  }
  @Post('internaciones') internar(@Body() d: InternarDto, @Req() r: Peticion) {
    return this.s.internar(d.citaId, r);
  }
  @Patch('internaciones/:id/cama') asignar(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: AsignarDto,
    @Req() r: Peticion,
  ) {
    return this.s.internacion(i, 'asignar', d.camaId, r);
  }
  @Patch('internaciones/:id/alta') alta(
    @Param('id', ParseIntPipe) i: number,
    @Req() r: Peticion,
  ) {
    return this.s.internacion(i, 'alta', 0, r);
  }
  @Patch('internaciones/:id/salida') salida(
    @Param('id', ParseIntPipe) i: number,
    @Req() r: Peticion,
  ) {
    return this.s.internacion(i, 'salida', 0, r);
  }
  @Get('incidencias') incidencias(@Req() r: Peticion) {
    return this.s.incidencias(r);
  }
  @Post('incidencias') incidente(@Body() d: IncidenteDto, @Req() r: Peticion) {
    return this.s.incidente(d.detalle, r);
  }
  @Patch('incidencias/:id') resolver(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: IncidenteDto,
    @Req() r: Peticion,
  ) {
    return this.s.resolver(i, d.detalle, r);
  }
  @Get('avisos') avisos(@Req() r: Peticion) {
    return this.s.avisos(r);
  }
  @Patch('avisos/:id') avisado(@Param('id', ParseIntPipe) i: number, @Req() r: Peticion) {
    return this.s.comunicado(i, r);
  }
}
