import { Injectable, Inject } from '@nestjs/common';
import type { Response } from 'express';
import type { Pool } from 'pg';
import PDFDocument from 'pdfkit';
import { BASEDEDATOS, filas } from '../basededatos/basededatos.module';
import { Peticion, permitir, uno, validar, fechaOk, ahora } from '../comun';
import { FiltroDto } from './dto/filtro.dto';
@Injectable()
export class ReportesService {
  constructor(@Inject(BASEDEDATOS) private db: Pool) {}
  async resumen(d: FiltroDto, r: Peticion) {
    permitir(r.usuario, 'Administrador', 'Médico');
    validar(fechaOk(d.desde) && fechaOk(d.hasta) && d.desde <= d.hasta, 'Período inválido.');
    const id = r.usuario.rol === 'Médico' ? r.usuario.id : d.medicoId || 0;
    return filas(
      this.db,
      `SELECT m.especialidad,CONCAT(m.nombre,' ',m.apellido) medico,c.estado,COUNT(*)::int total
  FROM citas c JOIN usuarios m ON m.id=c.medico_id WHERE c.fecha BETWEEN $1 AND $2 AND ($3=0 OR c.medico_id=$4) AND ($5='' OR m.especialidad=$6)
  GROUP BY m.id,m.especialidad,m.nombre,m.apellido,c.estado ORDER BY m.especialidad,m.nombre,c.estado`,
      [d.desde, d.hasta, id, id, d.especialidad || '', d.especialidad || ''],
    );
  }
  private documento(res: Response, nombre: string, titulo: string) {
    res.attachment(nombre).type('application/pdf');
    const doc = new PDFDocument({ size: 'A4', margin: 48 });
    doc.pipe(res);
    doc.fillColor('#145cb9').fontSize(17).text('CLÍNICA PRIVADA').moveDown();
    doc.fillColor('#16304f').fontSize(23).text(titulo).moveDown(0.5);
    doc
      .fontSize(10)
      .text('Emitido ' + ahora() + ' · La Paz, Bolivia')
      .moveDown();
    return doc;
  }
  async pdf(d: FiltroDto, r: Peticion, res: Response) {
    const datos = await this.resumen(d, r),
      doc = this.documento(res, 'reporte-citas.pdf', 'Reporte de citas');
    doc.fontSize(12).text('Período: ' + d.desde + ' al ' + d.hasta);
    doc.text('Especialidad: ' + (d.especialidad || 'Todas')).moveDown();
    for (const x of datos) {
      doc
        .text(x.especialidad + ' · ' + x.medico + ' · ' + x.estado + ': ' + x.total)
        .moveDown(0.3);
    }
    doc
      .moveDown()
      .text('Total de registros: ' + datos.reduce((n, x) => n + Number(x.total), 0));
    doc.end();
  }
  async individual(id: number, r: Peticion) {
    // Paciente y médico acceden únicamente a sus propias citas; el personal no recibe notas clínicas por esta vía.
    return uno(
      this.db,
      `SELECT c.id,c.fecha,c.hora,c.fin,c.estado,CONCAT(m.nombre,' ',m.apellido) medico,m.especialidad,CONCAT(p.nombre,' ',p.apellido) paciente,e.nombre consultorio
   FROM citas c JOIN usuarios m ON m.id=c.medico_id JOIN usuarios p ON p.id=c.paciente_id JOIN espacios e ON e.id=c.consultorio_id
   WHERE c.id=$1 AND (($2='Paciente' AND c.paciente_id=$3) OR ($4='Médico' AND c.medico_id=$5) OR $6 IN ('Administrador','Recepción'))`,
      [id, r.usuario.rol, r.usuario.id, r.usuario.rol, r.usuario.id, r.usuario.rol],
    );
  }
  async constancia(id: number, r: Peticion, res: Response) {
    const x = await this.individual(id, r);
    validar(x.estado === 'Atendida', 'La constancia se habilita después de la atención.');
    const doc = this.documento(res, 'constancia-' + id + '.pdf', 'Constancia de asistencia');
    doc
      .fontSize(13)
      .text(
        'Se registra la asistencia de ' +
          x.paciente +
          ' a la consulta del ' +
          x.fecha +
          ' a las ' +
          x.hora +
          '.',
      )
      .moveDown();
    doc
      .text('Especialidad: ' + x.especialidad)
      .text('Profesional: ' + x.medico)
      .text('Consultorio: ' + x.consultorio)
      .text('Registro de cita: ' + id);
    doc.end();
  }
  async calendario(id: number, r: Peticion, res: Response) {
    const x = await this.individual(id, r);
    validar(x.estado === 'Confirmada', 'La cita debe estar confirmada.');
    const marca = (h: string) =>
      new Date(x.fecha + 'T' + h + ':00-04:00')
        .toISOString()
        .replace(/[-:]/g, '')
        .replace(/\.\d{3}/, '');
    const escapar = (s: string) =>
      s
        .replace(/\\/g, '\\\\')
        .replace(/\r?\n/g, '\\n')
        .replace(/[,;]/g, (c) => '\\' + c);
    res
      .attachment('cita-' + id + '.ics')
      .type('text/calendar')
      .send(
        [
          'BEGIN:VCALENDAR',
          'VERSION:2.0',
          'PRODID:-//Clinica Privada//Agenda//ES',
          'BEGIN:VEVENT',
          'UID:cita-' + id + '@clinica.local',
          'DTSTAMP:' +
            new Date()
              .toISOString()
              .replace(/[-:]/g, '')
              .replace(/\.\d{3}/, ''),
          'DTSTART:' + marca(x.hora),
          'DTEND:' + marca(x.fin),
          'SUMMARY:' + escapar(x.especialidad + ' · ' + x.medico),
          'LOCATION:' + escapar(x.consultorio),
          'END:VEVENT',
          'END:VCALENDAR',
          '',
        ].join('\r\n'),
      );
  }
  bitacora(r: Peticion) {
    permitir(r.usuario, 'Administrador');
    return filas(
      this.db,
      `SELECT b.id,u.correo,b.evento,b.detalle,b.ip,b.navegador,b.momento
 FROM bitacora b JOIN usuarios u ON u.id=b.usuario_id ORDER BY b.momento DESC,b.id DESC LIMIT 500`,
    );
  }
}
