# Diccionario de datos - AgroConecta

Este documento resume las tablas persistentes implementadas en Supabase. También puede consultarse el esquema ejecutable en `../supabase/schema/schema.sql`.

## Identidad y catálogo

| Tabla | Campos principales | Claves | Relación |
|---|---|---|---|
| `profiles` | id, full_name, phone, role, organization_name, location, description, avatar_url, is_admin, created_at | PK/FK a `auth.users.id` | Perfil único por usuario |
| `categories` | id, name, description, is_active, created_at | PK `id` | Contiene subcategorías |
| `subcategories` | id, category_id, name, is_active, created_at | PK `id`; FK `category_id` | Pertenece a una categoría |
| `reference_products` | id, subcategory_id, name, variety, suggested_unit, description, image_url, is_active, created_at | PK `id`; FK `subcategory_id` | Producto normalizado de referencia |

## Publicaciones y usuarios

| Tabla | Campos principales | Claves | Relación |
|---|---|---|---|
| `listings` | id, seller_id, reference_product_id, title, description, category_id, subcategory_id, variety, price, unit, quantity, location, availability, delivery_modes, contact_allowed, status, created_at, updated_at | PK `id`; FK de vendedor, producto y catálogo | Oferta creada por un vendedor |
| `listing_photos` | id, listing_id, image_url, storage_path, sort_order, created_at | PK `id`; FK `listing_id` | 0..* fotos por publicación |
| `favorites` | user_id, listing_id, created_at | PK compuesta `(user_id, listing_id)` | Relación muchos a muchos |
| `conversations` | id, buyer_id, seller_id, listing_id, created_at | PK `id`; FK participantes y publicación | Conversación vinculada a una oferta |
| `messages` | id, conversation_id, sender_id, body, read_at, created_at | PK `id`; FK conversación y remitente | Mensajes de una conversación |
| `notifications` | id, user_id, type, title, body, link, read_at, created_at | PK `id`; FK destinatario | Notificaciones del usuario |
| `reports` | id, reporter_id, listing_id, reason, details, status, created_at | PK `id`; FK reportante y publicación | Reportes de publicaciones |
| `contact_messages` | id, name, email, topic, message, status, created_at | PK `id` | Solicitudes públicas de contacto |

## Carrito, pedidos y pagos

| Tabla | Campos principales | Claves | Relación |
|---|---|---|---|
| `carts` | user_id, status, created_at, updated_at | PK/FK a `profiles.id` | Un carrito activo por usuario |
| `cart_items` | cart_id, listing_id, quantity, created_at, updated_at | PK compuesta `(cart_id, listing_id)` | Productos y cantidades del carrito |
| `orders` | id, buyer_id, seller_id, status, subtotal, delivery_address, observations, payment_method, payment_status, created_at, updated_at | PK `id`; FK comprador y vendedor | Pedido asociado a un vendedor |
| `order_items` | order_id, listing_id, quantity, unit, unit_price, subtotal, created_at | PK compuesta `(order_id, listing_id)` | Líneas inmutables del pedido |
| `payments` | id, order_id, method, amount, status, provider_reference, created_at, updated_at | PK `id`; UK/FK `order_id` | Un registro de pago por pedido |

## Estados

- Publicaciones: `active`, `inactive`, `blocked`.
- Disponibilidad: `Disponible`, `Temporada`, `Por pedido`, `Agotado`.
- Pedidos: `pending`, `confirmed`, `preparing`, `in_transit`, `delivered`, `cancelled`.
- Pagos: `pending`, `confirmed`, `rejected`, `refunded`.
- Métodos de pago: `cash`, `bank_transfer`, `cod`.
- Reportes y contacto: `open`, `reviewing`, `resolved`.

## Reglas de integridad

- `quantity` del pedido debe ser mayor que cero.
- `unit_price`, `subtotal`, `price` y `amount` no pueden ser negativos.
- Al crear pedidos, el inventario disponible se descuenta dentro de la transacción.
- Al cancelar un pedido, el inventario se restaura mediante trigger.
- Una conversación debe tener comprador y vendedor distintos y es única por `(buyer_id, seller_id, listing_id)`.
- Solo productores, comerciantes y vendedores pueden gestionar publicaciones.
- Solo compradores autenticados pueden ejecutar `create_agroconecta_orders`.
