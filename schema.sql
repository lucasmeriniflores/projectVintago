-- =========================================================================
-- VINTAGO - SCHEMA DE BANCO DE DADOS LIMPO (POSTGRESQL / SUPABASE)
-- Use este arquivo para limpar suas tabelas e recriá-las totalmente zeradas!
-- ideal para configurar seu banco real sem nenhum cadastro de teste.
-- =========================================================================

-- Limpar tabelas antigas caso existam para evitar conflitos de Schema
DROP TABLE IF EXISTS reviews CASCADE;
DROP TABLE IF EXISTS catalog_items CASCADE;
DROP TABLE IF EXISTS suppliers CASCADE;
DROP TABLE IF EXISTS user_profiles CASCADE;
DROP TABLE IF EXISTS emergency_requests CASCADE;

-- 1. Tabela de Perfis de Usuários (Clientes e Fornecedores)
CREATE TABLE user_profiles (
    email VARCHAR(255) PRIMARY KEY,
    role VARCHAR(50) NOT NULL CHECK (role IN ('cliente', 'fornecedor')),
    password_hash VARCHAR(255) NOT NULL, -- Senha criptografada localmente com SHA-256
    nome_completo VARCHAR(255) NOT NULL,
    telefone VARCHAR(50) NOT NULL,
    endereco TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Tabela de Fornecedores / Garagens
CREATE TABLE suppliers (
    id VARCHAR(100) PRIMARY KEY,
    name VARCHAR(255) NOT NULL, -- Nome da Garagem
    owner_name VARCHAR(255) NOT NULL, -- Nome do Proprietário
    owner_email VARCHAR(255) NOT NULL REFERENCES user_profiles(email) ON DELETE CASCADE,
    location VARCHAR(255) NOT NULL,
    contact_phone VARCHAR(50) NOT NULL,
    logo_url TEXT DEFAULT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    rating DECIMAL(2,1) DEFAULT 5.0,
    reviews_count INT DEFAULT 0,
    fast_delivery BOOLEAN DEFAULT FALSE, -- Tem algum veículo para entrega imediata
    delivery_time VARCHAR(50) DEFAULT '45 min',
    description TEXT NOT NULL,
    verified BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Tabela de Veículos Clássicos (Catálogo)
CREATE TABLE catalog_items (
    id VARCHAR(100) PRIMARY KEY,
    supplier_id VARCHAR(100) NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL, -- Nome do veículo (ex: Cadillac Eldorado 1953)
    category VARCHAR(50) NOT NULL, -- 'classicos', 'esportivo', 'limosine', 'conversivel', 'kombis'
    year INT NOT NULL,
    photos TEXT[] NOT NULL, -- Array de URLs das fotos (mínimo 3 fotos)
    price VARCHAR(50) NOT NULL, -- Valor de aluguel (ex: 'R$ 800')
    immediate_available BOOLEAN DEFAULT TRUE,
    reserved_dates DATE[] DEFAULT ARRAY[]::DATE[], -- Array de datas reservadas/agendadas
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabela de Avaliações (Reviews)
CREATE TABLE reviews (
    id VARCHAR(100) PRIMARY KEY,
    supplier_id VARCHAR(100) NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    author VARCHAR(255) NOT NULL,
    company VARCHAR(255) NOT NULL, -- Ex: 'Casamento Yasmin & Gustavo'
    rating INT NOT NULL CHECK (rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    review_date VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Tabela de Alertas de Emergência (SOS Casamentos)
CREATE TABLE emergency_requests (
    id VARCHAR(100) PRIMARY KEY,
    company_name VARCHAR(255) NOT NULL, -- Quem disparou (Noivos afetados)
    category_name VARCHAR(100) NOT NULL, -- Nome da categoria desejada
    category_id VARCHAR(50) NOT NULL, -- Codigo da categoria
    item_description TEXT NOT NULL, -- Descrição do imprevisto / modelo quebrado
    address VARCHAR(255) NOT NULL, -- Local do evento
    timestamp VARCHAR(100) NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    creator_email VARCHAR(255) DEFAULT NULL, -- Vincula ao cliente específico que postou
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 6. Tabela de Formas de Pagamento (Cartões Salvos)
CREATE TABLE payment_methods (
    id VARCHAR(100) PRIMARY KEY,
    user_email VARCHAR(255) NOT NULL REFERENCES user_profiles(email) ON DELETE CASCADE,
    card_holder VARCHAR(255) NOT NULL,
    card_number_masked VARCHAR(50) NOT NULL,
    expiration_date VARCHAR(10) NOT NULL,
    brand VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Tabela de Reservas / Aluguéis
CREATE TABLE reservations (
    id VARCHAR(100) PRIMARY KEY,
    client_email VARCHAR(255) NOT NULL REFERENCES user_profiles(email) ON DELETE CASCADE,
    supplier_id VARCHAR(100) NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    item_id VARCHAR(100) NOT NULL REFERENCES catalog_items(id) ON DELETE CASCADE,
    reserved_dates DATE[] NOT NULL,
    base_price DECIMAL(10, 2) NOT NULL,
    freight_price DECIMAL(10, 2) NOT NULL,
    site_fee DECIMAL(10, 2) NOT NULL,
    total_price DECIMAL(10, 2) NOT NULL,
    payment_method_id VARCHAR(100) REFERENCES payment_methods(id) ON DELETE SET NULL,
    status VARCHAR(50) DEFAULT 'pago',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Tabela de Mensagens de Chat Interno
CREATE TABLE chat_messages (
    id VARCHAR(100) PRIMARY KEY,
    sender_email VARCHAR(255) NOT NULL REFERENCES user_profiles(email) ON DELETE CASCADE,
    receiver_email VARCHAR(255) NOT NULL REFERENCES user_profiles(email) ON DELETE CASCADE,
    message TEXT NOT NULL,
    item_id VARCHAR(100) REFERENCES catalog_items(id) ON DELETE SET NULL,
    selected_dates DATE[] DEFAULT ARRAY[]::DATE[],
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================================
-- DESATIVAR ROW LEVEL SECURITY (RLS) PARA ACESSO DIRETO VIA CLIENT-SIDE
-- Execute estes comandos no seu painel do Supabase para corrigir o erro 42501
-- =========================================================================
ALTER TABLE user_profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers DISABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE reviews DISABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods DISABLE ROW LEVEL SECURITY;
ALTER TABLE reservations DISABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages DISABLE ROW LEVEL SECURITY;


