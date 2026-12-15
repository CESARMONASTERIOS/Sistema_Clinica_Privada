import {
  IsISO8601,
  IsInt,
  Min,
  Matches,
  IsOptional,
  IsIn,
  IsString,
  Length,
  IsBoolean,
  Max,
} from 'class-validator';
import { AREAS } from '../../comun';
export class FechaDto {
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) fecha: string;
}
export class CreateCitaDto extends FechaDto {
  @IsInt() @Min(1) medicoId: number;
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/) hora: string;
  @IsOptional() @IsInt() @Min(1) pacienteId?: number;
}
export class UpdateCitaDto extends CreateCitaDto {
  @IsString() @Matches(/\S/) @Length(3, 200) motivo: string;
}
export class MotivoDto {
  @IsString() @Matches(/\S/) @Length(3, 200) motivo: string;
}
export class EstadoDto {
  @IsIn(['Confirmada', 'En sala', 'En consulta', 'Atendida', 'No asistió']) estado: string;
  @IsOptional() @IsString() @Length(1, 1500) resumen?: string;
  @IsOptional() @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) control?: string;
}
export class RespuestaDto {
  @IsBoolean() aceptar: boolean;
}
export class EsperaDto {
  @IsIn(AREAS) especialidad: string;
  @IsOptional() @IsInt() @Min(1) pacienteId?: number;
}
export class HorarioDto {
  @IsInt() @Min(1) @Max(7) dia: number;
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/) inicio: string;
  @Matches(/^(?:[01]\d|2[0-3]):[0-5]\d$/) fin: string;
  @IsIn([15, 20, 30, 45, 60]) minutos: number;
}
