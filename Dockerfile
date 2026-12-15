# ==========================================
# ETAPA 1 - FRONTEND CON REACT
# ==========================================

# Utilizamos Node.js versión 24
FROM node:24-bookworm-slim AS interfaz

# Directorio de trabajo del frontend
WORKDIR /interfaz

# Copiamos los archivos de dependencias
COPY Frontend/package*.json ./

# Instalamos las dependencias
RUN npm ci --no-audit --no-fund

# Copiamos el código del frontend
COPY Frontend/ ./

# Compilamos React
RUN npm run build


# ==========================================
# ETAPA 2 - BACKEND CON NESTJS
# ==========================================

# Utilizamos Node.js para el backend
FROM node:24-bookworm-slim AS servidor

# Directorio de trabajo del backend
WORKDIR /servidor

# Copiamos los archivos de dependencias
COPY Backend/package*.json ./

# Instalamos las dependencias
RUN npm ci --no-audit --no-fund

# Copiamos el código de NestJS
COPY Backend/ ./

# Compilamos el backend
RUN npm run build

# Eliminamos dependencias de desarrollo
RUN npm prune --omit=dev --no-audit --no-fund


# ==========================================
# ETAPA 3 - SISTEMA DE LA CLÍNICA
# ==========================================

FROM node:24-bookworm-slim

# Directorio principal
WORKDIR /app

# Configuración de producción
ENV NODE_ENV=production

# Copiamos las dependencias del servidor
COPY --from=servidor /servidor/node_modules ./node_modules

# Copiamos NestJS compilado
COPY --from=servidor /servidor/dist ./dist

# Copiamos React compilado
COPY --from=interfaz /interfaz/dist ./web

# Copiamos la base de datos PostgreSQL
COPY Backend/BD.sql ./BD.sql

# Copiamos el archivo de arranque
COPY despliegue/arranque.cjs ./arranque.cjs

# Copiamos el script de administración de Sistemas al contenedor.
COPY Backend/scripts/sistema.cjs ./scripts/sistemas.cjs

# Ejecutamos con un usuario sin privilegios
USER node

# Puerto del servidor
EXPOSE 3001

# Iniciamos la aplicación
CMD ["node", "arranque.cjs"]
