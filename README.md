# simplecrm

CRM modular *self-hosted* para la gestión integral de clientes, contactos, direcciones, catálogo de productos, presupuestos y facturación, diseñado para desplegarse con Docker y PostgreSQL.

## Características principales

* **Multiempresa emisora:** Configuración de una o varias empresas con su propio logotipo, razón social, NIF/CIF, dirección fiscal, series independientes de numeración y textos legales (Registro Mercantil).
* **Gestión de clientes y cumplimiento RGPD:**
  * Ficha completa con prefijo telefónico internacional (por defecto `+34`), datos fiscales y navegación dedicada sin ventanas emergentes.
  * **Múltiples contactos por cliente:** Creación automática de contacto por defecto, catálogo configurable de tipos de contacto y ordenación por prioridad.
  * **Múltiples direcciones por cliente:** Tipos base protegidos (*Facturación* y *Entrega*) más tipos personalizados, ordenación por prioridad, normalización de direcciones y enlaces directos a Google Maps, correo y teléfono.
  * **Supresión RGPD:** Eliminación permanente de datos personales, contactos y direcciones del cliente conservando los presupuestos y facturas anonimizados para mantener la integridad contable.
* **Catálogo de productos y servicios:** Alta, edición y borrado de productos con precio unitario e impuesto por defecto, además de autocompletado al redactar líneas y registro automático de conceptos nuevos.
* **Presupuestos:**
  * Selección de dirección de facturación (con alta rápida inline si el cliente necesita una nueva).
  * Desglose por línea (unidades, precio, impuesto y total), agrupación de impuestos por tipo, subtotal, total, fecha de vencimiento y vista limpia preparada para impresión o exportación a PDF.
  * Conversión directa a factura dentro del plazo de validez y duplicado rápido si la factura asociada se anula.
* **Facturas inmutables:**
  * Emisión directa o vinculada a un presupuesto (con navegación bidireccional entre ambos documentos).
  * Bloqueo de edición y borrado tras la emisión; admite registro de estado **Cobrada** (fecha de cobro y código de asiento contable bancario), **Anulación** con motivo y envío por correo a los contactos seleccionados del cliente.
* **Interfaz adaptable:** Menú lateral izquierdo plegable, vista adaptada a móvil, tema claro/oscuro, ancho de pantalla configurable, logotipo/favicon personalizables e interfaz en español e inglés.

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
   Copia la plantilla `.env.example` a `.env` y sustituye los valores por credenciales seguras de producción:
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
   Abre `http://localhost:3005` (o la IP/dominio de tu servidor en el puerto configurado) y completa los datos de tu empresa emisora en **Configuración**.

## Actualización y persistencia de datos

Los datos de PostgreSQL se almacenan en el volumen persistente `pg_data` y los logotipos subidos en `./storage`.

* **Para actualizar la aplicación tras cambios en el código sin perder datos:**
  ```bash
  docker compose up -d --build app
  ```
* **Precaución:** No ejecutes `docker compose down -v`, ya que el parámetro `-v` elimina los volúmenes asociados y borraría la base de datos.

## Estructura del proyecto

```text
simplecrm/
├── backend/
│   ├── prisma/              # Esquema de datos y migraciones PostgreSQL
│   └── src/
│       ├── core/            # Prisma, rutas de almacenamiento, ordenación y facturación
│       └── modules/         # API REST (clients, companies, products, quotes, invoices, settings)
├── frontend/
│   └── src/
│       ├── components/      # Layout lateral, hoja imprimible y verificador de direcciones
│       ├── context/         # Estado global de branding, tema, ancho e idioma
│       ├── i18n/            # Traducciones (es / en)
│       └── pages/           # Vistas de clientes, productos, presupuestos, facturas y ajustes
├── storage/                 # Almacenamiento persistente local para logotipos (ignorado en Git)
├── docker-compose.yml
└── Dockerfile
```
