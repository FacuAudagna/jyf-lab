-- Extension para UUIDs si prefieres IDs no correlativos (opcional)
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 0. Tabla de Usuarios (Autenticación y Roles)
CREATE TABLE users (
    id_user SERIAL PRIMARY KEY,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) DEFAULT 'operador', -- Ej: 'admin', 'operador'
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    verification_token VARCHAR(255),
    reset_token VARCHAR(255),
    reset_token_expires TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 1. Tabla de Clientes
CREATE TABLE customers (
    id_customer SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    last_name VARCHAR(100),
    email VARCHAR(150) UNIQUE,
    phone VARCHAR(20),
    birth_date DATE,
    preferences JSONB DEFAULT '{}', -- Flexibilidad NoSQL dentro de SQL
    registration_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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
    current_stock DECIMAL(10,2) NOT NULL DEFAULT 0,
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
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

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
    unit_cost_applied DECIMAL(10,2) NOT NULL CHECK (unit_cost_applied >= 0) -- Costo unitario histórico al momento de la cotización
);

-- 5.2. Movimientos de Stock de Productos (Auditoría de cargas, ajustes, consumos y reintegros)
CREATE TABLE product_stock_movements (
    id_movement SERIAL PRIMARY KEY,
    id_product INT NOT NULL REFERENCES products(id_product),
    movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('alta', 'carga', 'ajuste', 'consumo', 'reintegro')),
    quantity DECIMAL(10,2) NOT NULL, -- Con signo: positivo suma stock, negativo descuenta
    previous_stock DECIMAL(10,2) NOT NULL,
    new_stock DECIMAL(10,2) NOT NULL,
    reason TEXT,
    id_order INT REFERENCES orders(id_order) ON DELETE SET NULL,
    created_by INT REFERENCES users(id_user),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_product_stock_movements_product ON product_stock_movements (id_product, created_at DESC);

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

