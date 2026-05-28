-- =========================================================================
-- VINTAGO - LIMPAR CONTEÚDO DO BANCO DE DADOS (POSTGRESQL / SUPABASE)
-- Use este script para apagar todos os registros de teste e iniciar o site limpo.
-- Mantém a estrutura das tabelas e as configurações intactas.
-- =========================================================================

-- Opção 1: Comando rápido usando TRUNCATE (Recomendado para PostgreSQL/Supabase)
-- O modificador RESTART IDENTITY zera os contadores de ID autoincrementais (se houver).
-- O modificador CASCADE limpa as chaves estrangeiras automaticamente.

TRUNCATE TABLE 
    chat_messages, 
    reservations, 
    payment_methods, 
    emergency_requests, 
    reviews, 
    catalog_items, 
    suppliers, 
    user_profiles 
RESTART IDENTITY CASCADE;

-- Opção 2: Caso seu banco de dados não suporte TRUNCATE CASCADE por alguma restrição,
-- descomente as linhas abaixo para apagar os registros usando DELETE em ordem reversa de dependência:

-- DELETE FROM chat_messages;
-- DELETE FROM reservations;
-- DELETE FROM payment_methods;
-- DELETE FROM emergency_requests;
-- DELETE FROM reviews;
-- DELETE FROM catalog_items;
-- DELETE FROM suppliers;
-- DELETE FROM user_profiles;
