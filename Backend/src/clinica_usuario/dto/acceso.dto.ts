import { Transform } from 'class-transformer';
import { IsBoolean, IsEmail, IsString, Length, IsUUID, Matches, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
// Normalizamos el correo en una sola clase compartida por ingreso, alta y recuperación.
export class CorreoDto {
  @ApiProperty()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
  @IsEmail()
  @MaxLength(200)
  correo: string;
}
export class RegistroDto extends CorreoDto {
  @ApiProperty() @IsString() @Matches(/\S/) @Length(2, 70) nombre: string;
  @ApiProperty() @IsString() @Matches(/\S/) @Length(2, 70) apellido: string;
  @ApiProperty() @Matches(/^[0-9]{5,12}([ -][0-9A-Za-z]{1,4})?$/) ci: string;
  @ApiProperty() @Matches(/^\+?[0-9]{7,15}$/) telefono: string;
  @ApiProperty() @IsString() @Length(8, 72) clave: string;
}
export class IngresoDto extends CorreoDto {
  @ApiProperty() @IsString() @Length(1, 72) clave: string;
  @ApiProperty() @IsUUID() reto: string;
  @ApiProperty() @IsString() @Length(1, 12) respuesta: string;
}
export class RecuperarDto extends CorreoDto {
  // Se recibe texto para conservar ceros a la izquierda.
  @ApiProperty({ example: '012345', minLength: 6, maxLength: 6 })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'Escribe el código de seis dígitos.' })
  codigo: string;
  @ApiProperty() @IsString() @Length(8, 72) clave: string;
}
export class ResolverDto {
  @ApiProperty()
  @IsBoolean()
  aprobar: boolean;
}
export class ContactoDto {
  @ApiProperty() @Matches(/^\+?[0-9]{7,15}$/) telefono: string;
}