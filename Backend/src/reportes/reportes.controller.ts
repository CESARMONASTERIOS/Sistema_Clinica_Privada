import { Controller, Get, Query, Req, Res, Param, ParseIntPipe } from '@nestjs/common';
import { ApiCookieAuth, ApiTags, ApiProduces } from '@nestjs/swagger';
import type { Response } from 'express';
import { ReportesService } from './reportes.service';
import { FiltroDto } from './dto/filtro.dto';
import type { Peticion } from '../comun';
// Los documentos se descargan con la misma cookie de sesión que la aplicación.
@ApiTags('Reportes y auditoría')
@ApiCookieAuth('sesion')
@Controller('reportes')
export class ReportesController {
  constructor(private s: ReportesService) {}
  @Get('resumen') resumen(@Query() d: FiltroDto, @Req() r: Peticion) {
    return this.s.resumen(d, r);
  }
  @Get('citas.pdf') @ApiProduces('application/pdf') pdf(
    @Query() d: FiltroDto,
    @Req() r: Peticion,
    @Res() res: Response,
  ) {
    return this.s.pdf(d, r, res);
  }
  @Get('constancia/:id') @ApiProduces('application/pdf') constancia(
    @Param('id', ParseIntPipe) i: number,
    @Req() r: Peticion,
    @Res() res: Response,
  ) {
    return this.s.constancia(i, r, res);
  }
  @Get('calendario/:id') @ApiProduces('text/calendar') calendario(
    @Param('id', ParseIntPipe) i: number,
    @Req() r: Peticion,
    @Res() res: Response,
  ) {
    return this.s.calendario(i, r, res);
  }
  @Get('bitacora') bitacora(@Req() r: Peticion) {
    return this.s.bitacora(r);
  }
}
