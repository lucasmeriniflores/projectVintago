import { createClient } from "@supabase/supabase-js";

// @ts-ignore
const env = import.meta.env || {};
const supabaseUrl = env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = env.VITE_SUPABASE_ANON_KEY || "";

// Flag para identificar se o usuário já conectou o banco de dados Supabase real dele
export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

if (!isSupabaseConfigured) {
  console.info(
    "💡 Dica de Configuração: Insira suas chaves 'VITE_SUPABASE_URL' and 'VITE_SUPABASE_ANON_KEY' no painel de Secrets ou no arquivo .env para conectar ao seu banco de dados Supabase real!"
  );
}

// Inicializa o cliente real única vez
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export function handleStorageRlsError(err: any) {
  if (err && (err.code === "42501" || err.code === "PGRST301" || (err.message && err.message.toLowerCase().includes("security")))) {
    window.alert(
      `⚠️ IMPORTANTE: Erro de Permissão RLS no Bucket 'vehicles' (Storage do Supabase)\n\n` +
      `Seu bucket 'vehicles' foi marcado como Público, o que permite o download. No entanto, as ações de UPLOAD (gravação) são bloqueadas pelas políticas padrão de RLS do Supabase.\n\n` +
      `Para liberar downloads e uploads no seu bucket de imagens imediatamente, siga um dos procedimentos abaixo:\n\n` +
      `👉 RESOLUÇÃO RÁPIDA (Via SQL Editor):\n` +
      `1. No menu esquerdo do seu painel do Supabase, clique em 'SQL Editor'.\n` +
      `2. Clique em 'New Query' (Nova Consulta), cole o código SQL abaixo e clique em 'Run' (Executar):\n\n` +
      `   CREATE POLICY "Permitir Upload Público" ON storage.objects \n` +
      `   FOR INSERT TO anon, authenticated \n` +
      `   WITH CHECK (bucket_id = 'vehicles');\n\n` +
      `   CREATE POLICY "Permitir Select Público" ON storage.objects \n` +
      `   FOR SELECT TO anon, authenticated \n` +
      `   USING (bucket_id = 'vehicles');\n\n` +
      `   CREATE POLICY "Permitir Update Público" ON storage.objects \n` +
      `   FOR UPDATE TO anon, authenticated \n` +
      `   USING (bucket_id = 'vehicles');\n\n` +
      `👉 RESOLUÇÃO SEGUNDA CHANCE (Via Painel de Storage):\n` +
      `1. Acesse 'Storage' -> selecione seu bucket 'vehicles'.\n` +
      `2. Na aba superior 'Policies' (Políticas de Acesso), adicione uma nova política.\n` +
      `3. Escolha o template para permitir todas as operações aos usuários não-autenticados (públicos/anon).`
    );
  }
}

/**
 * Envia um arquivo real de imagem para o Storage Bucket do Supabase de forma totalmente integrada.
 * @param file O arquivo File de imagem selecionado pelo usuário.
 * @returns Retorna a URL pública final da imagem cadastrada no bucket para salvar na tabela do banco.
 */
export async function uploadVehiclePhoto(file: File): Promise<string> {
  if (!supabase) {
    throw new Error("Supabase não configurado. Por favor, adicione as chaves no painel do desenvolvedor de AI Studio.");
  }

  // Define um nome único e seguro para o arquivo para evitar colisões
  const fileExt = file.name.split(".").pop() || "png";
  const uniqueId = Math.random().toString(36).substring(2, 9);
  const fileName = `${Date.now()}_${uniqueId}.${fileExt}`;

  // Tenta upload para o bucket 'vehicles'. Se o bucket não existir, o console do Supabase ajuda a criar fácil na aba Storage.
  const { data, error } = await supabase.storage
    .from("vehicles")
    .upload(fileName, file, {
      cacheControl: "3600",
      upsert: false,
    });

  if (error) {
    console.warn("Storage upload error - certifique-se que criou o bucket 'vehicles' como Public no painel do Supabase!", error);
    handleStorageRlsError(error);
    throw error;
  }

  // Gera a URL pública de acesso para colocar direto no array de fotos do veículo
  const { data: publicUrlData } = supabase.storage
    .from("vehicles")
    .getPublicUrl(fileName);

  return publicUrlData.publicUrl;
}
