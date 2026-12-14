# simplecrm

> **Aviso importante — Software en desarrollo:** Este proyecto se encuentra actualmente en fase de desarrollo activo. **No se recomienda su uso en entornos de producción.** Si decides utilizarlo, lo haces bajo tu propia responsabilidad y **sin ningún tipo de garantía**, expresa o implícita, sobre su funcionamiento, seguridad o integridad de los datos.

CRM modular *self-hosted* para la gestión integral de clientes, contactos, direcciones, catálogo de productos, presupuestos y facturación, diseñado para desplegarse con Docker y PostgreSQL.

## Características principales

* **Autenticación, roles y permisos granulares:**
  * Inicio de sesión con correo electrónico y contraseña (con asistente inicial para crear el primer usuario **Administrador**).
  * Roles base (**Administrador** y **Operario**) y creación de roles personalizados con permisos independientes de **Ver**, **Crear/Editar**, **Eliminar** y **Exportar CSV** por módulo.
  * Registro de auditoría (usuario creador y última modificación) visible exclusivamente para usuarios con rol **Administrador**.
* **Multiempresa emisora:** Configuración de una o varias empresas con su propio logotipo, razón social, NIF/CIF, dirección fiscal, series independientes de numeración y textos legales (Registro Mercantil).
* **Gestión de clientes y cumplimiento RGPD:**
  * Ficha completa con prefijo telefónico internacional (por defecto `+34`), datos fiscales y navegación dedicada sin ventanas emergentes.
  * **Múltiples contactos por cliente:** Creación automática de contacto por defecto, catálogo configurable de tipos de contacto (incluyendo *Facturación*, *Contabilidad*, *Principal*, *Oficial*) y ordenación por prioridad.
  * **Múltiples direcciones por cliente:** Tipos base protegidos (*Facturación* y *Entrega*) más tipos personalizados, ordenación por prioridad, normalización de direcciones y enlaces directos a Google Maps, correo y teléfono.
  * **Supresión RGPD:** Eliminación permanente de datos personales, contactos y direcciones del cliente conservando los presupuestos y facturas anonimizados para mantener la integridad contable.
* **Catálogo de productos y servicios:** Alta, edición y borrado de productos con precio unitario e impuesto por defecto, autocompletado al redactar líneas y registro automático de conceptos nuevos.
* **Presupuestos:**
  * Selección de dirección de facturación (con alta rápida inline si el cliente necesita una nueva).
  * Instantánea inmutable de los datos del cliente y de la empresa emisora en el momento de su creación.
  * Desglose por línea (unidades, precio, impuesto y total), agrupación de impuestos por tipo, subtotal, total, fecha de vencimiento y vista limpia preparada para impresión o exportación a PDF.
  * Conversión directa a factura dentro del plazo de validez y duplicado rápido si la factura asociada se anula.
* **Facturas:**
  * Emisión directa o vinculada a un presupuesto (con navegación bidireccional entre ambos documentos).
  * Inmutables tras su emisión; admiten registro de estado **Cobrada** (fecha de cobro y código de asiento contable bancario), **Anulación** con motivo, envío por correo a los contactos seleccionados del cliente y borrado definitivo reservado a administradores.
* **Exportación a CSV e interfaz adaptable:** Exportación a CSV configurable por rol y módulo, menú lateral izquierdo plegable, vista adaptada a móvil, tema claro/oscuro, ancho de pantalla configurable, logotipo/favicon personalizables e interfaz en español e inglés.

## Stack tecnológico

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, Lucide Icons, SweetAlert2.
* **Backend:** Node.js, Express, TypeScript, Prisma ORM, Sharp, Multer.
* **Base de datos e infraestructura:** PostgreSQL 16, Docker y Docker Compose.

## Requisitos previos

* Docker y Docker Compose instalados.

## Instalación y despliegue

1. **Clona el repositorio:**
   ```bash
   git clone https://github.com/ldbl1/simplecrm
   cd simplecrm
   ```

2. **Configura las variables de entorno:**
   Copia la plantilla `.env.example` a `.env` y sustituye los valores por credenciales seguras:
   ```bash
   cp .env.example .env
   ```
   Ejemplo de configuración en `.env`:
   ```env
   POSTGRES_USER=simplecrm
   POSTGRES_PASSWORD=CAMBIAR_POR_CONTRASEÑA_SEGURA
   POSTGRES_DB=simplecrm
   DATABASE_URL=postgresql://simplecrm:CAMBIAR_POR_CONTRASEÑA_SEGURA@db:5432/simplecrm?schema=public
   PORT=3005
   ```

3. **Construye y levanta los contenedores:**
   ```bash
   docker compose up -d --build
   ```

4. **Accede a la aplicación:**
   Abre `http://localhost:3005` en tu navegador, crea el primer usuario **Administrador** (correo y contraseña) y configura tu empresa emisora en **Configuración**.

## Actualización y mantenimiento

Los datos de PostgreSQL se almacenan en el volumen persistente `pg_data` y los logotipos subidos en `./storage`.

### Actualizar la aplicación sin perder datos

```bash
docker compose up -d --build app
```

### Resetear la contraseña de un administrador (o cualquier usuario)

Si necesitas restablecer la contraseña de una cuenta conociendo su correo electrónico (también reactiva el usuario si estaba desactivado):

```bash
docker compose exec app npm run reset-password -- admin@empresa.com NuevaClaveSegura2026
```

*(Sustituye `admin@empresa.com` y `NuevaClaveSegura2026` por el correo y la nueva contraseña deseada).*

### Borrado completo de datos

#### Opción A — Reinicio limpio conservando roles y catálogos base

Elimina todos los usuarios, empresas, clientes, contactos, direcciones, productos, presupuestos, facturas y logotipos subidos, pero **conserva** los roles (`Administrador`, `Operario`) y los tipos base de contacto y dirección:

```bash
docker compose exec -T db psql -U simplecrm -d simplecrm << 'SQL'
TRUNCATE TABLE
  "Payment",
  "InvoiceLine",
  "Invoice",
  "QuoteLine",
  "Quote",
  "ClientContact",
  "ClientAddress",
  "Client",
  "Product",
  "Company",
  "User",
  "AppSettings"
RESTART IDENTITY CASCADE;
SQL

rm -f storage/branding/*.png
docker compose restart app
```

#### Opción B — Borrado total de la base de datos y volúmenes desde cero

Elimina por completo los contenedores, la red y el volumen `pg_data` de PostgreSQL, y vuelve a levantar la aplicación desde cero:

```bash
docker compose down -v
rm -f storage/branding/*.png
docker compose up -d --build
```

## Estructura del proyecto

```text
simplecrm/
├── backend/
│   ├── prisma/              # Esquema de datos y migraciones PostgreSQL
│   └── src/
│       ├── core/            # Prisma, autenticación/permisos, rutas de almacenamiento y facturación
│       ├── modules/         # API REST (auth, users, roles, clients, companies, products, quotes, invoices, settings)
│       └── scripts/         # Utilidades CLI (reset-password)
├── frontend/
│   └── src/
│       ├── components/      # Layout lateral, hoja imprimible, auditoría y verificador de direcciones
│       ├── context/         # Estado global de sesión/permisos, branding, tema, ancho e idioma
│       ├── i18n/            # Traducciones (es / en)
│       ├── pages/           # Vistas de login, clientes, productos, presupuestos, facturas, usuarios/roles y ajustes
│       └── utils/           # Exportación CSV y diálogos SweetAlert2
├── storage/                 # Almacenamiento persistente local para logotipos (ignorado en Git)
├── docker-compose.yml
└── Dockerfile
```
