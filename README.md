# Chihuahueños S.A. de C.V. — Plataforma Enterprise de Boletos Interestatales

Solución de nivel producción empresarial para el **Proyecto Final de Desarrollo Web Avanzado 25-2**.

## Arquitectura del Sistema

```mermaid
flowchart LR
  Client["Navegador / Móvil"] --> Gateway["Nginx Reverse Proxy (:3000)"]
  Gateway -->|"/"| Web["Next.js 14 Standalone (:3000)"]
  Gateway -->|"/api/* & /socket.io/*"| API["NestJS 10 API (:4000)"]
  API --> PG[("PostgreSQL 16\nMigraciones + Locks")]
  API --> Redis[("Redis 7\nWS Adapter + Cron Mutex")]
  API --> S3[("SeaweedFS S3\nIdentidades Privadas")]
```

## Capacidades Enterprise Implementadas

1. **Arquitectura y Escalabilidad:**
   - **Migraciones TypeORM (`synchronize: false`)** con sembrado idempotente protegido mediante `pg_advisory_lock`.
   - **WebSockets escalables horizontalmente** con `@socket.io/redis-adapter` y tracking distribuido de sesiones en Redis.
   - **Expiración distribuida** con mutex en Redis (`SET NX PX`) y bus de eventos desacoplado (`@nestjs/event-emitter`).
   - **Consultas optimizadas:** agregación SQL (`COUNT(*) FILTER`) para disponibilidad de asientos, filtro de salidas futuras y paginación real.
   - **Cabinas dinámicas (`BusLayout`):** soporte para múltiples configuraciones de autobús (p. ej., 32 y 40 plazas) desde base de datos.
2. **Seguridad y Robustez:**
   - **RBAC + JWT:** autenticación administrativa (`POST /api/auth/login`) protegiendo creación/edición/eliminación de rutas, salidas y auditoría de compras.
   - **Sesiones firmadas con HMAC-SHA256 (`POST /api/auth/session`):** previene suplantación (IDOR) al bloquear o liberar asientos.
   - **Verificación de identidad (Bonus):** validación binaria por **magic bytes** (JPG, PNG, WEBP, PDF) en memoria antes de subir a **S3/MinIO**, descarga mediante **URLs firmadas temporales HMAC** con `X-Content-Type-Options: nosniff` y `Content-Security-Policy: sandbox`.
   - **Protección perimetral:** `helmet`, CORS con lista blanca (`ALLOWED_ORIGINS`), `@nestjs/throttler` (rate limiting), `GlobalExceptionFilter`, logging estructurado JSON con `x-request-id` y reintento ante colisión de folio (`23505`).
3. **UX/UI, Accesibilidad y DevOps:**
   - **Reverse Proxy Nginx:** mismo origen para Frontend, REST API y WebSockets (funciona en localhost, LAN y HTTPS sin puertos quemados).
   - **Accesibilidad (a11y):** focus trap + `Escape` en modales, controles semánticos, límites `error.tsx`/`not-found.tsx`/`loading.tsx`, cancelación con `AbortController` y ticker de expiración en cliente.
   - **Docker endurecido:** `npm ci` determinista con lockfiles, usuario no-root (`USER node`), healthchecks en todos los servicios y `docker-compose.prod.yml`.
   - **Documentación OpenAPI / Swagger:** disponible en `/api/docs`.

---

## Arranque rápido

```bash
docker compose up --build
```

- **Aplicación web (vía Nginx):** http://localhost:3000
- **Documentación Swagger / OpenAPI:** http://localhost:3000/api/docs
- **Consola MinIO (S3 local):** http://localhost:9001

### Credenciales administrativas por defecto (desarrollo/demo)
Configurables mediante `.env` (ver [.env.example](./.env.example)):
- **Correo:** `admin@chihuahuenos.mx`
- **Contraseña:** `AdminChihuahuenos2026!`

### Despliegue en producción
```bash
cp .env.example .env
# Editar .env con secretos reales antes de desplegar
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
```

---

## Pruebas automatizadas y Migraciones

```bash
# Pruebas unitarias del backend (magic bytes, HMAC, concurrencia, rollback S3, colisión 23505)
cd backend && npm test

# Ejecutar / revertir migraciones manualmente
cd backend && npm run migration:run
cd backend && npm run migration:revert
```

## Variables de entorno requeridas (validadas con Joi al iniciar)

| Variable | Descripción |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a PostgreSQL 16 |
| `REDIS_URL` | URI de Redis 7 (`redis://redis:6379`) |
| `JWT_SECRET`, `SESSION_SECRET` | Secretos >= 16 caracteres para JWT y firmas HMAC |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenciales del rol `ADMIN` (mín. 8 caracteres) |
| `ALLOWED_ORIGINS` | Lista blanca CORS separada por comas |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` | Almacenamiento de objetos compatible con S3 (MinIO / AWS S3) |
