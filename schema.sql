-- Extension para UUIDs si prefieres IDs no correlativos (opcional)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 0. Tabla de Usuarios (Autenticación y Roles)
CREATE TABLE users (
    id_user SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) DEFAULT 'operador', -- Ej: 'admin', 'operador'
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    verification_token VARCHAR(255),
    reset_token VARCHAR(255),
    reset_token_expires TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX idx_users_email_lower
  ON users (LOWER(BTRIM(email)))
  WHERE email IS NOT NULL AND BTRIM(email) <> '';

-- 1. Tabla de Clientes
CREATE TABLE customers (
    id_customer SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20),
    birth_date DATE,
    preferences JSONB DEFAULT '{}', -- Flexibilidad NoSQL dentro de SQL
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_customers_active_name ON customers (is_active, name, last_name);
CREATE UNIQUE INDEX idx_customers_email_lower
  ON customers (LOWER(BTRIM(email)))
  WHERE email IS NOT NULL AND BTRIM(email) <> '';

-- 2. Tabla de Insumos (Stock)
CREATE TABLE supplies (
    id_supply SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    unit_of_measurement VARCHAR(20), -- ej: 'unidades', 'ml', 'mts'
    current_stock DECIMAL(10,2) DEFAULT 0,
    minimum_stock DECIMAL(10,2) DEFAULT 0,
    unit_cost DECIMAL(10,2) DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    provider VARCHAR(150),
    created_by INT REFERENCES users(id_user),
    updated_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabla de Productos (Catálogo final comercializable)
CREATE TABLE products (
    id_product SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    unit_of_measurement VARCHAR(20) DEFAULT 'unid.',
    price DECIMAL(15,2) NOT NULL DEFAULT 0,
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0, -- Saldo disponible neto (no es un conteo físico absoluto; puede ser negativo)
    minimum_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
    is_active BOOLEAN DEFAULT TRUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabla de Pedidos (Órdenes de Trabajo)
CREATE TABLE orders (
    id_order SERIAL PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL,
    id_customer INT REFERENCES customers(id_customer),
    creation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    delivery_date DATE NOT NULL,
    status VARCHAR(30) DEFAULT 'pendiente', -- 'pendiente', 'en_diseno', 'en_produccion', 'completado', 'entregado', 'cancelado'
    total_budgeted DECIMAL(15,2) DEFAULT 0,
    observaciones TEXT,
    cancellation_reason TEXT,
    created_by INT REFERENCES users(id_user),
    updated_by INT REFERENCES users(id_user),
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    row_version INT NOT NULL DEFAULT 0, -- Se incrementa en cada cambio de estado/stock: rechaza confirmaciones obsoletas
    stock_review_required BOOLEAN NOT NULL DEFAULT FALSE, -- Orden anterior a la corrección de stock pendiente de conciliación
    stock_review_note TEXT
);
CREATE INDEX idx_orders_creation_date ON orders (creation_date);
CREATE INDEX idx_orders_delivery_date ON orders (delivery_date, id_order);

-- 5. Tabla Relacional de Productos por Pedido (Maestro-Detalle con Precios Congelados)
CREATE TABLE order_products (
    id_order_product SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_product INT NOT NULL REFERENCES products(id_product),
    quantity DECIMAL(10,2) NOT NULL,
    unit_price_applied DECIMAL(15,2) NOT NULL, -- Precio unitario histórico al momento del alta
    subtotal DECIMAL(15,2) NOT NULL
);

-- 5.1. Tabla Relacional de Insumos por Pedido (Consumo de Materias Primas con Costo Congelado)
CREATE TABLE order_supplies (
    id_order_supply SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_supply INT NOT NULL REFERENCES supplies(id_supply),
    quantity DECIMAL(10,2) NOT NULL CHECK (quantity > 0),
    unit_cost_applied DECIMAL(10,2) NOT NULL CHECK (unit_cost_applied >= 0), -- Costo unitario histórico al momento del consumo
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    operation_key VARCHAR(80),
    notes TEXT
);
CREATE INDEX idx_order_supplies_order ON order_supplies (id_order, id_order_supply);

-- 5.2. Movimientos de Stock de Productos (Auditoría de cambios del saldo disponible neto)
-- products.current_stock es el SALDO DISPONIBLE NETO: unidades libres menos compromisos pendientes
-- de órdenes. Puede ser negativo cuando se confirmó «Avanzar igual» sin cobertura.
CREATE TABLE product_stock_movements (
    id_movement SERIAL PRIMARY KEY,
    id_product INT NOT NULL REFERENCES products(id_product),
    movement_type VARCHAR(20) NOT NULL,
    quantity DECIMAL(10,2) NOT NULL, -- Con signo: positivo suma al saldo, negativo descuenta
    previous_stock DECIMAL(10,2) NOT NULL,
    new_stock DECIMAL(10,2) NOT NULL,
    reason TEXT,
    id_order INT REFERENCES orders(id_order) ON DELETE SET NULL,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    legacy BOOLEAN NOT NULL DEFAULT FALSE, -- TRUE: registrado antes de la corrección de stock (Migración 001)
    allocated_qty DECIMAL(10,2), -- Unidades asignadas a un faltante en movimientos 'cobertura' (sin cambio de saldo)
    CONSTRAINT product_stock_movements_type_check
      CHECK (movement_type IN ('alta', 'carga', 'ajuste', 'consumo', 'reintegro', 'liberacion', 'cobertura')),
    CONSTRAINT product_stock_movements_allocated_check CHECK (allocated_qty IS NULL OR allocated_qty >= 0)
);
CREATE INDEX idx_product_stock_movements_product ON product_stock_movements (id_product, created_at DESC);
CREATE INDEX idx_product_stock_movements_date ON product_stock_movements (created_at DESC, id_movement DESC);

-- 5.3. Afectación de stock por renglón de orden (estado vigente)
-- Ciclo activo (En Producción, Completado, Entregado): backed_qty + pending_qty = demand_qty.
-- Fuera del ciclo: demand_qty = 0 y conserved_qty guarda trabajo útil para retomar esta misma orden.
CREATE TABLE order_stock_lines (
    id_order_product INT PRIMARY KEY REFERENCES order_products(id_order_product) ON DELETE RESTRICT,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_product INT NOT NULL REFERENCES products(id_product),
    demand_qty DECIMAL(10,2) NOT NULL DEFAULT 0,    -- Demanda del ciclo de producción vigente
    backed_qty DECIMAL(10,2) NOT NULL DEFAULT 0,    -- Unidades respaldadas afectadas a la orden
    pending_qty DECIMAL(10,2) NOT NULL DEFAULT 0,   -- Faltante: comprometido sin cobertura
    conserved_qty DECIMAL(10,2) NOT NULL DEFAULT 0, -- Conservadas para esta orden, fuera del stock general
    pending_since TIMESTAMP,                        -- Antigüedad del compromiso (prioridad de cobertura)
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    delivered_qty DECIMAL(10,2) NOT NULL DEFAULT 0, -- Entregadas al cliente en el ciclo vigente, sin devolución declarada
    CONSTRAINT order_stock_lines_nonnegative CHECK (
      demand_qty >= 0 AND backed_qty >= 0 AND pending_qty >= 0 AND conserved_qty >= 0
    ),
    CONSTRAINT order_stock_lines_demand_explained CHECK (backed_qty + pending_qty = demand_qty),
    CONSTRAINT order_stock_lines_conserved_outside_cycle CHECK (demand_qty = 0 OR conserved_qty = 0),
    CONSTRAINT order_stock_lines_pending_since CHECK (pending_qty = 0 OR pending_since IS NOT NULL),
    CONSTRAINT order_stock_lines_delivered_check CHECK (delivered_qty >= 0 AND delivered_qty <= backed_qty)
);
-- Sin unicidad por producto: órdenes anteriores pueden tener renglones repetidos con precios históricos distintos
CREATE INDEX idx_order_stock_lines_order_product ON order_stock_lines (id_order, id_product);
CREATE INDEX idx_order_stock_lines_pending
  ON order_stock_lines (id_product, pending_since, id_order_product) WHERE pending_qty > 0;

-- 5.4. Auditoría de tratamientos de inventario por orden (incluye cambios de asignación sin cambio de saldo)
CREATE TABLE order_stock_events (
    id_event SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    id_order_product INT REFERENCES order_products(id_order_product) ON DELETE SET NULL,
    id_product INT REFERENCES products(id_product),
    event_type VARCHAR(30) NOT NULL CHECK (event_type IN (
      'afectacion', 'reutilizacion', 'faltante', 'cobertura', 'devolucion', 'conservacion',
      'descarte', 'liberacion', 'conciliacion', 'revision', 'devolucion_declarada'
    )),
    quantity DECIMAL(10,2) NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    id_movement INT REFERENCES product_stock_movements(id_movement) ON DELETE SET NULL,
    operation_key VARCHAR(80),
    notes TEXT,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_order_stock_events_order ON order_stock_events (id_order, id_event);

-- 5.5. Operaciones de stock ya aplicadas (idempotencia ante reintentos o doble clic)
CREATE TABLE stock_operations (
    operation_key VARCHAR(80) PRIMARY KEY,
    id_order INT REFERENCES orders(id_order) ON DELETE CASCADE,
    operation_type VARCHAR(40) NOT NULL,
    response JSONB NOT NULL,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    scope_type VARCHAR(20),          -- 'order' o 'product'
    scope_id INT,                    -- Orden o producto sobre el que se aplicó
    request_fingerprint VARCHAR(64)  -- Huella SHA-256 del tipo y contenido de la solicitud
);

-- 6. Historial de Transiciones de Estado y Taller
CREATE TABLE order_status_history (
    id_history SERIAL PRIMARY KEY,
    id_order INT NOT NULL REFERENCES orders(id_order) ON DELETE CASCADE,
    previous_status VARCHAR(30),
    new_status VARCHAR(30) NOT NULL,
    notes TEXT,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Tabla de Diseños (Assets)
CREATE TABLE designs (
    id_design SERIAL PRIMARY KEY,
    id_order INT REFERENCES orders(id_order),
    file_name VARCHAR(255),
    storage_url TEXT, -- Ruta al archivo real
    version INT DEFAULT 1,
    is_mockup BOOLEAN DEFAULT FALSE,
    metadata JSONB -- Para guardar DPI, perfiles de color, etc.
);


-- 8. Control de migraciones versionadas (server/db/migrate.js).
-- Una base creada con este archivo ya contiene el modelo de la Migración 001.
CREATE TABLE schema_migrations (
    id VARCHAR(100) PRIMARY KEY,
    description TEXT,
    applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO schema_migrations (id, description)
VALUES ('001_stock_allocation', 'Afectación de stock por orden, faltantes, conservación, auditoría e idempotencia'),
       ('002_stock_delivery_and_operation_scope', 'Unidades entregadas por renglón, alcance de operaciones idempotentes y renglones históricos repetidos'),
       ('003_fix_delivered_cycle', 'Corrige unidades entregadas heredadas de un ciclo anterior tras reactivar directamente en Completado'),
       ('004_order_supplies_consumption', 'Agrega auditoría de consumo de insumos por orden (usuario, fecha, operación y nota) e índice por orden'),
       ('005_customers_active_and_email_index', 'Agrega vigencia lógica (is_active), updated_at e índice único normalizado de email en clientes'),
       ('006_users_optional_email', 'Permite correo opcional (NULL) en usuarios y agrega índice único normalizado para emails no vacíos');
