# Natural Pet — Backend

API REST para la tienda y el panel de administración de **Natural Pet S.R.L.**

## Tecnologías
- Node.js + Express 5
- MongoDB + Mongoose 9
- JWT + bcryptjs
- express-validator

## Configuración
1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar `.env.example` a `.env` y completar las variables:
   ```env
   PORT=5000
   MONGODB_URI=mongodb://127.0.0.1:27017/natural_pet
   NODE_ENV=development
   JWT_SECRET=una_clave_larga_y_segura
   JWT_EXPIRE=30d
   CORS_ORIGIN=*
   ```
   En producción `JWT_SECRET` es obligatorio.
3. Ejecutar:
   ```bash
   npm run dev      # nodemon
   npm start        # producción
   ```

## Modelo de venta (precios)
Cada producto maneja:
- `precioMenor`: bolsa cerrada por menor (precio principal en la tienda).
- `precioMayor`: precio por bolsa a partir del mínimo mayorista (`Settings.wholesaleMinQuantity`, por defecto 10).
- `precioLista` / `kilos`: referencia para calcular el precio por kilo si no hay `precioXKilo`.
- `precioXKilo`: precio por kilo suelto (solo productos con `esAlimento = true`).
- `esExclusive` / `precioExclusivo`: productos visibles solo para clientes registrados.

El pedido se recalcula siempre en el servidor (`src/services/order.service.js`): valida precios y stock, aplica cupones y recargos, descuenta stock y suma puntos. El cliente no puede manipular los importes.

## Orden del catálogo
- `Product.orden` y `Category.orden`: a mayor valor, aparecen primero (por defecto los productos nuevos se ubican arriba).
- `PUT /api/products/reorder` (`{ orderedIds }`), `PATCH /api/products/:id/top`, `PUT /api/categories/reorder` (`{ orderedIds }`) — solo admin.
- `Settings.gridColumnsDesktop` (3–6, por defecto 5) y `Settings.gridColumnsMobile` (1–2, por defecto 2) definen la grilla de productos en la home y el catálogo.
- El script `normalize-catalog.js` asigna un orden inicial a productos y categorías que no lo tengan.

## Seguridad
- Rutas de escritura de productos, combos, categorías, configuración y cupones requieren `Authorization: Bearer <token>` con rol `admin`.
- Listados públicos usan autenticación opcional (los admin ven productos/combos inactivos).
- Login bloquea cuentas inactivas. Las contraseñas se guardan hasheadas y nunca se exponen.

## Endpoints principales
| Recurso | Público | Admin |
| :--- | :--- | :--- |
| `/api/products` | `GET /`, `GET /:slug` | `POST /`, `PUT /:id`, `PUT /bulk/category`, `DELETE /:id`, `PATCH /:id/status` |
| `/api/combos` | `GET /`, `GET /:id` | `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/categories` | `GET /` | `POST /`, `DELETE /:id` |
| `/api/settings` | `GET /` | `PUT /` |
| `/api/discounts` | `POST /validate` | `GET /`, `POST /`, `PUT /:id`, `DELETE /:id` |
| `/api/orders` | `POST /guest` | `GET /`, `PUT /:id` (más `POST /`, `GET /my-orders` para usuarios autenticados) |
| `/api/auth` | `POST /login`, `POST /register` | `GET /users`, `POST /users`, `PUT /users/:id`, `DELETE /users/:id`, `PATCH /users/:id/status` |
| `/api/emails` | `POST /subscribe`, `POST /unsubscribe` | `GET /` |

## Scripts útiles
- `npm run normalize-catalog`: categoriza productos en ALIMENTO PARA PERRO / ALIMENTO PARA GATOS / ACCESORIOS, ajusta `esAlimento` y completa `precioXKilo` cuando falta.
- `node src/scripts/seed-products.js`: importa el catálogo desde `arti_gru.json`.
- `node create-admin.js`: crea el usuario administrador inicial.
