import { Controller, Get, Post, Patch, Body, Req, Res, HttpCode } from '@nestjs/common';
import { ApiTags, ApiCookieAuth } from '@nestjs/swagger';
import type { Response } from 'express';
import { ClinicaUsuarioService } from './clinica_usuario.service';
import { ContactoDto, IngresoDto, RegistroDto } from './dto/acceso.dto';
import { Publico } from './seguridad';
import type { Peticion } from '../comun';
const cookie = () => ({
  httpOnly: true,
  sameSite: 'strict' as const,
  secure: process.env.COOKIE_SECURE === 'true',
  path: '/',
});
@ApiTags('Acceso')
@ApiCookieAuth('sesion')
@Controller('acceso')
export class ClinicaUsuarioController {
  constructor(private s: ClinicaUsuarioService) {}
  @Publico() @Get('captcha') captcha(@Req() r: Peticion) {
    return this.s.reto(r);
  }
  @Publico() @Post('registro') registro(@Body() d: RegistroDto, @Req() r: Peticion) {
    return this.s.registrar(d, r);
  }
  // El token solo se transmite en la cookie HttpOnly, no en el JSON.
  @Publico() @Post('ingreso') @HttpCode(200) async ingreso(
    @Body() d: IngresoDto,
    @Req() r: Peticion,
    @Res({ passthrough: true }) res: Response,
  ) {
    const x = await this.s.ingresar(d, r);
    res.cookie('clinica_sid', x.token, { ...cookie(), maxAge: 8 * 3600000 });
    return x.usuario;
  }
  @Get('yo') yo(@Req() r: Peticion) {
    return r.usuario;
  }
  @Patch('contacto') contacto(@Body() d: ContactoDto, @Req() r: Peticion) {
    return this.s.contacto(d.telefono, r);
  }
  @Post('salida') @HttpCode(200) async salida(
    @Req() r: Peticion,
    @Res({ passthrough: true }) res: Response,
  ) {
    const x = await this.s.salir(r);
    res.clearCookie('clinica_sid', cookie());
    return x;
  }
}
