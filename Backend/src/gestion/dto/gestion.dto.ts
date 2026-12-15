import {
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Length,
  Matches,
  Min,
} from 'class-validator';
import { HorarioDto } from '../../citas/dto/create-cita.dto';
// Las decisiones administrativas son explícitas y se registran junto con el usuario que las toma.
export class AusenciaDto {
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) desde: string;
  @IsISO8601({ strict: true }) @Matches(/^\d{4}-\d{2}-\d{2}$/) hasta: string;
  @IsString() @Matches(/\S/) @Length(3, 240) motivo: string;
}
export class SolicitarHorarioDto extends HorarioDto {
  @IsString() @Matches(/\S/) @Length(3, 240) motivo: string;
}
export class DecisionDto {
  @IsBoolean() aprobar: boolean;
  @IsOptional() @IsInt() @Min(1) suplenteId?: number;
}
export class CrearEspacioDto {
  @IsString() @Matches(/\S/) @Length(2, 70) nombre: string;
  @IsIn(['Consultorio', 'Cama']) tipo: string;
}
export class HabilitarDto {
  @IsBoolean() habilitado: boolean;
}
export class InternarDto {
  @IsInt() @Min(1) citaId: number;
}
export class AsignarDto {
  @IsInt() @Min(1) camaId: number;
}
export class IncidenteDto {
  @IsString() @Matches(/\S/) @Length(3, 240) detalle: string;
}
