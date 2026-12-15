# Frontend de Clínica Privada

Esta carpeta conserva la portada, las fotografías y los componentes del proyecto original. Las páginas de gestión usan React, TypeScript y Axios. Los pasos para levantar la base, el backend y este frontend están en `../README.md`.

- `src/App.tsx` define las rutas y qué roles pueden abrir cada pantalla.
- `src/Sesion.tsx` consulta la sesión en el servidor.
- `src/components/Panel.tsx` contiene el menú y el resumen de los cuatro paneles.
- `src/pages` contiene los formularios y las páginas de trabajo.
- `src/api.ts` configura Axios y los tipos de datos.
- `src/config.ts` permite indicar el número de WhatsApp de recepción con código de país. El botón de una cita abre un borrador y el paciente decide si lo envía.
