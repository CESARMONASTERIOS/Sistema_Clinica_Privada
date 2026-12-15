import {
  IsString,
  IsOptional,
  IsIn,
  IsInt,
  Min,
  Length,
  Matches,
  IsBoolean,
} from 'class-validator';
import { CorreoDto } from '../../clinica_usuario/dto/acceso.dto';
import { AREAS, ROLES } from '../../comun';
// Solo administración acepta el rol de personal; el alta pública siempre crea un paciente.
export class CreatePersonaDto extends CorreoDto {
  @IsString() @Matches(/\S/) @Length(2, 70) nombre: string;
  @IsString() @Matches(/\S/) @Length(2, 70) apellido: string;
  @IsOptional() @Matches(/^[0-9]{5,12}([ -][0-9A-Za-z]{1,4})?$/) ci?: string;
  @IsOptional() @Matches(/^\+?[0-9]{7,15}$/) telefono?: string;
  @IsIn(ROLES) rol: string;
  @IsOptional() @IsIn(AREAS) especialidad?: string;
  @IsOptional() @IsInt() @Min(1) consultorioId?: number;
}
export class UpdatePersonaDto {
  @IsOptional() @IsString() @Matches(/\S/) @Length(2, 70) nombre?: string;
  @IsOptional() @IsString() @Matches(/\S/) @Length(2, 70) apellido?: string;
  @IsOptional() @Matches(/^\+?[0-9]{7,15}$/) telefono?: string;
  @IsOptional() @IsBoolean() activo?: boolean;
  @IsOptional() @IsIn(ROLES) rol?: string;
  @IsOptional() @IsIn(AREAS) especialidad?: string;
  @IsOptional() @IsInt() @Min(1) consultorioId?: number;
}
