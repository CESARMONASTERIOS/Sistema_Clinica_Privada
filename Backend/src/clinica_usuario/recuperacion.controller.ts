import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Publico } from './seguridad';
import { CorreoDto, RecuperarDto, ResolverDto } from './dto/acceso.dto';
import type { Peticion } from '../comun';
import { RecuperacionService } from './recuperacion.service';

@ApiTags('Recuperación de contraseña')
@Controller('acceso/recuperar')
export class RecuperacionController {
  constructor(private servicio: RecuperacionService) {}

  // Los pacientes reciben el código directamente. El personal espera la aprobación de Sistemas.
  @Publico()
  @Post('solicitar')
  @HttpCode(202)
  @ApiOperation({ summary: 'Solicitar un código de recuperación' })
  solicitar(@Body() dto: CorreoDto, @Req() r: Peticion) {
    return this.servicio.solicitar(dto.correo, r);
  }

  // Verificamos el código antes de cambiar la contraseña.
  @Publico()
  @Post()
  @HttpCode(200)
  @ApiOperation({ summary: 'Consumir el código y cambiar la contraseña' })
  confirmar(@Body() dto: RecuperarDto, @Req() r: Peticion) {
    return this.servicio.confirmar(dto, r);
  }

  // El servicio comprueba el permiso de Sistemas en estas dos operaciones.
  @Get('personal')
  @ApiCookieAuth('sesion')
  @ApiOperation({ summary: 'Sistemas · revisar las solicitudes del personal' })
  listar(@Req() r: Peticion) {
    return this.servicio.listar(r);
  }

  @Patch('personal/:id')
  @ApiCookieAuth('sesion')
  @ApiOperation({ summary: 'Sistemas · autorizar el envío o rechazar una solicitud' })
  decidir(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ResolverDto,
    @Req() r: Peticion,
  ) {
    return this.servicio.decidir(id, dto.aprobar, r);
  }
}