import { IsOptional, IsIn, Matches, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { AREAS } from '../../comun';
// El gráfico y el documento PDF aceptan exactamente los mismos filtros.
export class FiltroDto {
  @Matches(/^\d{4}-\d{2}-\d{2}$/) desde: string;
  @Matches(/^\d{4}-\d{2}-\d{2}$/) hasta: string;
  @IsOptional() @IsIn(AREAS) especialidad?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) medicoId?: number;
}
