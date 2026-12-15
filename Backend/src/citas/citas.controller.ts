import {
  Body,
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Req,
  Query,
  Param,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiCookieAuth, ApiQuery } from '@nestjs/swagger';
import type { Peticion } from '../comun';
import { CitasService } from './citas.service';
import {
  CreateCitaDto,
  UpdateCitaDto,
  EstadoDto,
  MotivoDto,
  EsperaDto,
  RespuestaDto,
} from './dto/create-cita.dto';
// Las rutas de lectura y escritura aplican el alcance del rol en el servicio.
@ApiTags('Agenda')
@ApiCookieAuth('sesion')
@Controller('agenda')
export class CitasController {
  constructor(private s: CitasService) {}
  @Get('citas') citas(@Req() r: Peticion) {
    return this.s.listar(r);
  }
  @Get('turnos')
  @ApiQuery({ name: 'pacienteId', required: false })
  @ApiQuery({ name: 'excepto', required: false })
  @ApiQuery({ name: 'oferta', required: false })
  libres(
    @Query('medicoId', ParseIntPipe) m: number,
    @Query('fecha') f: string,
    @Query('pacienteId') p: string,
    @Query('excepto') x: string,
    @Query('oferta') o: string,
    @Req() r: Peticion,
  ) {
    return this.s.libres(m, f, Number(p) || 0, r, Number(x) || 0, Number(o) || 0);
  }
  @Post('citas') crear(@Body() d: CreateCitaDto, @Req() r: Peticion) {
    return this.s.crear(d, r);
  }
  @Patch('citas/:id') mover(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: UpdateCitaDto,
    @Req() r: Peticion,
  ) {
    return this.s.mover(i, d, r);
  }
  @Patch('citas/:id/estado') estado(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: EstadoDto,
    @Req() r: Peticion,
  ) {
    return this.s.estado(i, d, r);
  }
  @Delete('citas/:id') cancelar(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: MotivoDto,
    @Req() r: Peticion,
  ) {
    return this.s.cancelar(i, d.motivo, r);
  }
  @Get('cambios') cambios(@Req() r: Peticion) {
    return this.s.cambios(r);
  }
  @Patch('cambios/:id') cambio(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: RespuestaDto,
    @Req() r: Peticion,
  ) {
    return this.s.responderCambio(i, d.aceptar, r);
  }
  @Get('espera') lista(@Req() r: Peticion) {
    return this.s.espera(r);
  }
  @Post('espera') inscribir(@Body() d: EsperaDto, @Req() r: Peticion) {
    return this.s.inscribir(d, r);
  }
  @Post('espera/:id/oferta') ofrecer(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: CreateCitaDto,
    @Req() r: Peticion,
  ) {
    return this.s.ofrecer(i, d, r);
  }
  @Patch('espera/:id') respuesta(
    @Param('id', ParseIntPipe) i: number,
    @Body() d: RespuestaDto,
    @Req() r: Peticion,
  ) {
    return this.s.respuestaEspera(i, d.aceptar, r);
  }
}
