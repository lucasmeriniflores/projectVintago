# Supabase Setup Guide para Vintago

## ✅ Checklist de Configuração

Este guia ajuda você a configurar completamente o Supabase para o projeto Vintago.

---

## 1️⃣ Criar Projeto Supabase

1. Acesse [supabase.com](https://supabase.com)
2. Clique em **"New project"**
3. Selecione sua organização
4. **Project name**: `vintago` (ou como preferir)
5. **Database password**: Crie uma senha forte
6. **Region**: Selecione a região mais próxima (ex: South America - São Paulo)
7. Clique **"Create new project"** e aguarde ~2 minutos

---

## 2️⃣ Obter Chaves de API

1. No painel do Supabase, clique em **Settings** (ícone de engrenagem)
2. Vá para **API** no menu esquerdo
3. Copie:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon public** (a chave pública) → `VITE_SUPABASE_ANON_KEY`

4. Cole em `.env.local`:
```env
VITE_SUPABASE_URL="https://seu-projeto.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_..."
```

---

## 3️⃣ Criar Tabelas (Database Schema)

1. No painel, clique em **SQL Editor** (menu esquerdo)
2. Clique em **"New Query"**
3. Copie TODO o conteúdo de [schema.sql](../schema.sql)
4. Cole no editor SQL
5. Clique em **"Run"** (botão azul)
6. Aguarde a execução ✅

**Resultado esperado:** Nenhum erro, tabelas criadas com sucesso.

---

## 4️⃣ Criar Bucket de Storage (para fotos)

1. Clique em **Storage** (menu esquerdo)
2. Clique em **"Create a new bucket"**
3. **Bucket name**: `vehicles`
4. **Visibility**: ☑️ **Public** (IMPORTANTE!)
5. Clique **"Create bucket"**

---

## 5️⃣ Configurar Políticas RLS do Storage

⚠️ **IMPORTANTE:** Sem isso, uploads não funcionarão!

1. Dentro do bucket `vehicles`, clique na aba **"Policies"**
2. Clique **"New Policy"** → **"For full customization, use SQL Editor"**
3. Cole este SQL:

```sql
-- Permitir upload público
CREATE POLICY "Permitir Upload Público"
ON storage.objects
FOR INSERT TO anon, authenticated
WITH CHECK (bucket_id = 'vehicles');

-- Permitir download público
CREATE POLICY "Permitir Download Público"
ON storage.objects
FOR SELECT TO anon, authenticated
USING (bucket_id = 'vehicles');

-- Permitir atualização pública
CREATE POLICY "Permitir Atualizar Público"
ON storage.objects
FOR UPDATE TO anon, authenticated
USING (bucket_id = 'vehicles');

-- Permitir delete público
CREATE POLICY "Permitir Delete Público"
ON storage.objects
FOR DELETE TO anon, authenticated
USING (bucket_id = 'vehicles');
```

4. Clique **"Run"** ✅

---

## 6️⃣ Testar a Conexão

1. Abra seu projeto:
```bash
npm run dev
```

2. Abra o navegador em `http://localhost:3000`

3. Abra **Console do Navegador** (F12 → Console)

4. Procure por uma destas mensagens:
   - ✅ Nada de erro sobre Supabase
   - ✅ Consegue criar conta (Cliente ou Fornecedor)
   - ✅ Consegue adicionar veículos
   - ✅ Fotos fazem upload

---

## ❌ Troubleshooting

### "Supabase não configurado"
- Verifique se `.env.local` existe
- Confirme se as variáveis estão corretas
- Reinicie o servidor: `npm run dev`

### "Error 42501 - Row-level security"
- Execute o SQL do passo 3 novamente
- Ou desabilite RLS temporariamente:
```sql
ALTER TABLE suppliers DISABLE ROW LEVEL SECURITY;
ALTER TABLE catalog_items DISABLE ROW LEVEL SECURITY;
ALTER TABLE reviews DISABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles DISABLE ROW LEVEL SECURITY;
ALTER TABLE emergency_requests DISABLE ROW LEVEL SECURITY;
ALTER TABLE payment_methods DISABLE ROW LEVEL SECURITY;
ALTER TABLE reservations DISABLE ROW LEVEL SECURITY;
ALTER TABLE chat_messages DISABLE ROW LEVEL SECURITY;
```

### "Upload falha com erro de Storage"
- Verifique se bucket `vehicles` é **Public**
- Execute as políticas RLS do Storage (passo 5)
- Verifique se `handleStorageRlsError` aparece no console

### "Dados não sincronizam"
- Abra o **Supabase Dashboard** → **SQL Editor**
- Verifique se as tabelas foram criadas:
```sql
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';
```

---

## 🔒 Segurança (Importante!)

1. **Nunca commit `.env.local`** — está em `.gitignore`
2. **Use production keys separadas** em produção
3. **Habilite RLS em produção** (não deixe desabilitado)
4. **Rotação de chaves**: Troque as anon keys periodicamente no painel Supabase
5. **Backups**: Ative backups automáticos em Settings > Backups

---

## 📚 Próximos Passos

Depois que tudo estiver funcionando:

1. Implementar autenticação com `supabase.auth.signUp()`
2. Criar políticas RLS seguras (ver exemplo em Segurança)
3. Adicionar validações server-side com Postgres functions
4. Configurar webhooks para eventos (ex: novo SOS)

---

## 🆘 Precisa de Ajuda?

- Documentação Supabase: https://supabase.com/docs
- Dashboard do seu projeto: https://app.supabase.com
- Issues do projeto Vintago: [link do repo]
