import { Supplier, EmergencyRequest, ClienteProfile, FornecedorProfile, CatalogItem, Review } from "../types";
import { INITIAL_SUPPLIERS } from "../data";
import { supabase, isSupabaseConfigured } from "./supabase";

// Low-overhead fallback helper to hash passwords locally matching representation
export async function hashPassword(password: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(password + "vintago_salt_2026");

  if (globalThis.crypto?.subtle?.digest) {
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
  }

  return sha256Fallback(data);
}

function sha256Fallback(data: Uint8Array): string {
  const k = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const h = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const bytes = Array.from(data);
  const bitLength = bytes.length * 8;

  bytes.push(0x80);
  while ((bytes.length % 64) !== 56) bytes.push(0);
  for (let i = 7; i >= 0; i--) bytes.push((bitLength / Math.pow(2, i * 8)) & 0xff);

  const rightRotate = (value: number, amount: number) =>
    (value >>> amount) | (value << (32 - amount));

  for (let chunk = 0; chunk < bytes.length; chunk += 64) {
    const w = new Array<number>(64).fill(0);
    for (let i = 0; i < 16; i++) {
      const j = chunk + i * 4;
      w[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
    }
    for (let i = 16; i < 64; i++) {
      const s0 = (rightRotate(w[i - 15], 7) ^ rightRotate(w[i - 15], 18) ^ (w[i - 15] >>> 3)) >>> 0;
      const s1 = (rightRotate(w[i - 2], 17) ^ rightRotate(w[i - 2], 19) ^ (w[i - 2] >>> 10)) >>> 0;
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let [a, b, c, d, e, f, g, hh] = h;
    for (let i = 0; i < 64; i++) {
      const s1 = (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) >>> 0;
      const ch = ((e & f) ^ (~e & g)) >>> 0;
      const temp1 = (hh + s1 + ch + k[i] + w[i]) >>> 0;
      const s0 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) >>> 0;
      const maj = ((a & b) ^ (a & c) ^ (b & c)) >>> 0;
      const temp2 = (s0 + maj) >>> 0;
      hh = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h[0] = (h[0] + a) >>> 0;
    h[1] = (h[1] + b) >>> 0;
    h[2] = (h[2] + c) >>> 0;
    h[3] = (h[3] + d) >>> 0;
    h[4] = (h[4] + e) >>> 0;
    h[5] = (h[5] + f) >>> 0;
    h[6] = (h[6] + g) >>> 0;
    h[7] = (h[7] + hh) >>> 0;
  }

  return h.map(value => value.toString(16).padStart(8, "0")).join("");
}

export function handleSupabaseError(err: any, tableName: string) {
  console.error(`❌ Erro no Supabase (Tabela: ${tableName}):`, err);
  if (err && (err.code === "42501" || (err.message && err.message.includes("violates row-level security policy")))) {
    window.alert(
      `⚠️ IMPORTANTE: Erro de Segurança RLS (Supabase) na Tabela '${tableName}'\n\n` +
      `O seu banco de dados Supabase tem políticas de Row-Level Security (RLS) ativas que impedem o aplicativo de salvar dados diretamente.\n\n` +
      `Para liberar gravação nesta tabela imediatamente:\n` +
      `1. Acesse o painel do seu projeto no Supabase online.\n` +
      `2. No menu lateral esquerdo, clique em 'SQL Editor'.\n` +
      `3. Cole o seguinte código SQL e clique em RUN (Executar):\n\n` +
      `   ALTER TABLE ${tableName} DISABLE ROW LEVEL SECURITY;\n\n` +
      `Isso destrava o cadastro do perfil, garagens, carros ou SOS na mesma hora!`
    );
  }
}

export const DISTRICT_COORDS: Record<string, { lat: number; lng: number }> = {
  "joinville": { lat: -26.3015, lng: -48.8434 },
  "araquari": { lat: -26.3708, lng: -48.7183 },
  "florianopolis": { lat: -27.5969, lng: -48.5495 },
  "america": { lat: -26.2891, lng: -48.8492 },
  "gloria": { lat: -26.2845, lng: -48.8654 },
  "jurere": { lat: -27.4392, lng: -48.4988 },
  "lagoa da conceicao": { lat: -27.5852, lng: -48.4651 },
  "trindade": { lat: -27.5861, lng: -48.5142 },
  "coqueiros": { lat: -27.6052, lng: -48.5752 },
  "itapocu": { lat: -26.4382, lng: -48.7051 }
};

export function resolveLocationCoordinates(address: string): { lat: number; lng: number } {
  if (!address) return { lat: -26.3015, lng: -48.8434 };
  
  // 1. Tentar ler coordenadas exatas do Google Maps (ex: -26.3015, -48.8434 ou -26,3015, -48,8434)
  // Substitui vírgula entre números decimais para pontos, por exemplo, de -26,3015 para -26.3015
  const cleanCoords = address.replace(/(-?\d+),(\d+)/g, "$1.$2");
  
  // Agora buscamos duas sequências de números com ponto decimal (negativos ou não) separadas por espaço, vírgula, barra ou ponto-e-vírgula
  const geoRegex = /(-?\d+\.\d+)\s*[,\s/;|]\s*(-?\d+\.\d+)/;
  const match = cleanCoords.match(geoRegex);
  if (match) {
    const lat = parseFloat(match[1]);
    const lng = parseFloat(match[2]);
    if (!isNaN(lat) && !isNaN(lng)) {
      // Garantir parâmetros seguros no Sul se o usuário errar o sinal de menos
      const safeLat = lat > 0 || lat > -15 ? -Math.abs(lat) : lat;
      const safeLng = lng > 0 || lng > -35 ? -Math.abs(lng) : lng;
      return { lat: safeLat, lng: safeLng };
    }
  }

  const clean = address.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  
  // 2. Tentar correspondência explícita pelos bairros conhecidos
  for (const [key, coords] of Object.entries(DISTRICT_COORDS)) {
    if (clean.includes(key)) {
      return { ...coords };
    }
  }

  // 3. Fallback: Hash determinístico da string do endereço para gerar uma localização fixa no mapa de SC
  let hash = 0;
  for (let i = 0; i < clean.length; i++) {
    hash = (hash << 5) - hash + clean.charCodeAt(i);
    hash |= 0;
  }
  
  const absHash = Math.abs(hash);
  const latPerc = (absHash % 1000) / 1000;
  const lngPerc = ((absHash >> 3) % 1000) / 1000;
  
  // Mapear precisamente no centro expandido de SC (latMin: -27.8000, latMax: -26.1500, lngMin: -49.0000, lngMax: -48.4000)
  const lat = -27.8000 + (latPerc * 1.6500);
  const lng = -49.0000 + (lngPerc * 0.6000);
  
  return { lat, lng };
}

export const dbRepo = {
  // Suppliers/Garages persistence
  async getSuppliers(): Promise<Supplier[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        // 1. Buscar Fornecedores / Garagens
        const { data: sups, error: supsError } = await supabase
          .from("suppliers")
          .select("*");
          
        if (supsError) throw supsError;
        
        // 2. Buscar canhão de veículos clássicos (catálogo)
        const { data: items, error: itemsError } = await supabase
          .from("catalog_items")
          .select("*");
          
        if (itemsError) throw itemsError;
        
        // 3. Buscar Avaliações/Reviews
        const { data: revs, error: revsError } = await supabase
          .from("reviews")
          .select("*");
          
        if (revsError) throw revsError;

        // Formatação refinada de dados de forma relacional
        const suppliersList: Supplier[] = (sups || []).map(s => {
          const supplierItems: CatalogItem[] = (items || [])
            .filter(item => item.supplier_id === s.id)
            .map(item => ({
              id: item.id,
              supplierId: s.id,
              name: item.name,
              category: item.category,
              year: Number(item.year),
              photos: item.photos || [],
              price: item.price,
              immediateAvailable: Boolean(item.immediate_available),
              reservedDates: item.reserved_dates || [],
              description: item.description || ""
            }));
            
          const supplierReviews: Review[] = (revs || [])
            .filter(r => r.supplier_id === s.id)
            .map(r => ({
              id: r.id,
              supplierId: s.id,
              author: r.author,
              company: r.company,
              rating: Number(r.rating || 5),
              comment: r.comment,
              date: r.review_date
            }));
            
          return {
            id: s.id,
            name: s.name,
            ownerName: s.owner_name || "",
            location: s.location,
            contactEmail: s.owner_email || "",
            contactPhone: s.contact_phone,
            logo: s.logo_url || "Car",
            lat: Number(s.latitude),
            lng: Number(s.longitude),
            rating: Number(s.rating || 5.0),
            reviewsCount: Number(s.reviews_count || 0),
            fastDelivery: Boolean(s.fast_delivery),
            deliveryTime: s.delivery_time || "45 min",
            description: s.description || "",
            verified: Boolean(s.verified),
            catalogItems: supplierItems,
            reviews: supplierReviews
          };
        });

        // Se o Supabase estiver configurado pelas chaves do desenvolvedor,
        // retornamos a lista real do banco (mesmo que vazia), permitindo começar do zero de verdade!
        localStorage.setItem("vintago_suppliers", JSON.stringify(suppliersList));
        return suppliersList;
      } catch (err) {
        console.error("⚠️ Falha ao ler Supabase. Usando banco de dados local cacheado...", err);
      }
    }

    // Fallback offline / sem chaves conectadas
    const raw = localStorage.getItem("vintago_suppliers");
    if (!raw) {
      localStorage.setItem("vintago_suppliers", JSON.stringify(INITIAL_SUPPLIERS));
      return INITIAL_SUPPLIERS;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return INITIAL_SUPPLIERS;
    }
  },

  async saveSupplier(updatedSupplier: Supplier): Promise<Supplier[]> {
    // Primeiro salva no LocalStorage (instant feedback)
    const list = await this.getSuppliers();
    const index = list.findIndex(s => s.id === updatedSupplier.id);
    if (index !== -1) {
      list[index] = updatedSupplier;
    } else {
      list.unshift(updatedSupplier);
    }
    localStorage.setItem("vintago_suppliers", JSON.stringify(list));

    // Salva no Supabase via lógica transacional simulada
    if (isSupabaseConfigured && supabase) {
      try {
        // Salva a Garagem
        const { error: supError } = await supabase
          .from("suppliers")
          .upsert({
            id: updatedSupplier.id,
            name: updatedSupplier.name,
            owner_name: updatedSupplier.ownerName,
            owner_email: updatedSupplier.contactEmail,
            location: updatedSupplier.location,
            contact_phone: updatedSupplier.contactPhone,
            logo_url: updatedSupplier.logo,
            latitude: updatedSupplier.lat,
            longitude: updatedSupplier.lng,
            rating: updatedSupplier.rating,
            reviews_count: updatedSupplier.reviewsCount,
            fast_delivery: updatedSupplier.fastDelivery,
            delivery_time: updatedSupplier.deliveryTime,
            description: updatedSupplier.description,
            verified: updatedSupplier.verified
          });

        if (supError) throw supError;

        // 1. Identifica itens removidos e deleta do banco de dados para evitar que reapareçam
        try {
          const { data: existingItems } = await supabase
            .from("catalog_items")
            .select("id")
            .eq("supplier_id", updatedSupplier.id);

          const existingIds = (existingItems || []).map(x => x.id);
          const currentIds = updatedSupplier.catalogItems.map(x => x.id).filter(Boolean);
          const toDelete = existingIds.filter(id => !currentIds.includes(id));

          if (toDelete.length > 0) {
            await supabase
              .from("catalog_items")
              .delete()
              .in("id", toDelete);
          }
        } catch (delErr) {
          console.error("⚠️ Alerta ao limpar itens removidos do catálogo:", delErr);
        }

        // 2. Salva ou atualiza Itens do Catálogo de Carros Clássicos
        for (const item of updatedSupplier.catalogItems) {
          await supabase
            .from("catalog_items")
            .upsert({
              id: item.id || `car-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
              supplier_id: updatedSupplier.id,
              name: item.name,
              category: item.category,
              year: item.year,
              photos: item.photos,
              price: item.price,
              immediate_available: item.immediateAvailable,
              reserved_dates: item.reservedDates,
              description: item.description || ""
            });
        }

        // Salva Avaliações
        for (const r of updatedSupplier.reviews) {
          await supabase
            .from("reviews")
            .upsert({
              id: r.id,
              supplier_id: updatedSupplier.id,
              author: r.author,
              company: r.company,
              rating: r.rating,
              comment: r.comment,
              review_date: r.date
            });
        }
      } catch (err) {
        handleSupabaseError(err, "suppliers");
      }
    }

    return list;
  },

  // User Profiles persistence
  async saveUserProfile(
    role: "cliente" | "fornecedor",
    email: string,
    passwordPlain: string,
    profileData: ClienteProfile | FornecedorProfile
  ): Promise<void> {
    const key = `vintago_profile_${email.toLowerCase().trim()}`;
    const hashedPassword = await hashPassword(passwordPlain);
    const passwordHashValue = "sha256_" + hashedPassword;

    const payload = {
      role,
      email: email.toLowerCase().trim(),
      password: passwordHashValue,
      data: profileData
    };
    localStorage.setItem(key, JSON.stringify(payload));

    if (isSupabaseConfigured && supabase) {
      try {
        const nomeCompleto = role === "cliente"
          ? (profileData as ClienteProfile).nomeCompleto
          : (profileData as FornecedorProfile).nomeProprietario;

        const { error } = await supabase
          .from("user_profiles")
          .upsert({
            email: email.toLowerCase().trim(),
            role: role,
            password_hash: passwordHashValue,
            nome_completo: nomeCompleto,
            telefone: profileData.telefone,
            endereco: profileData.endereco
          });
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "user_profiles");
        throw err;
      }
    }
  },

  async getUserProfile(email: string): Promise<{
    role: "cliente" | "fornecedor";
    email: string;
    password: string;
    data: any;
    authVerified?: boolean;
    authError?: string;
  } | null> {
    const trimmedEmail = email.toLowerCase().trim();

    if (isSupabaseConfigured && supabase) {
      try {
        const { data: profile, error } = await supabase
          .from("user_profiles")
          .select("*")
          .eq("email", trimmedEmail)
          .maybeSingle();

        if (error) throw error;

        if (profile) {
          const mappedData = profile.role === "fornecedor" 
            ? {
                nomeGaragem: profile.nome_completo,
                nomeProprietario: profile.nome_completo,
                email: profile.email,
                telefone: profile.telefone,
                endereco: profile.endereco
              }
            : {
                nomeCompleto: profile.nome_completo,
                email: profile.email,
                telefone: profile.telefone,
                endereco: profile.endereco
              };

          const payload = {
            role: profile.role as "cliente" | "fornecedor",
            email: profile.email,
            password: profile.password_hash,
            data: mappedData
          };
          // Atualiza cache local
          localStorage.setItem(`vintago_profile_${trimmedEmail}`, JSON.stringify(payload));
          return payload;
        } else {
          // Se o Supabase de fato retornou vazio (perfil não existe no banco de dados),
          // limpamos o cache local para que não haja bypass e retornamos null imediatamente!
          localStorage.removeItem(`vintago_profile_${trimmedEmail}`);
          return null;
        }
      } catch (err) {
        console.error("⚠️ Falha ao ler perfil do Supabase. Procurando offline...", err);
      }
    }

    const key = `vintago_profile_${trimmedEmail}`;
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  },

  async signInSupabaseUser(
    email: string,
    passwordPlain: string,
    fallbackRole: "cliente" | "fornecedor" = "fornecedor"
  ): Promise<{
    role: "cliente" | "fornecedor";
    email: string;
    password: string;
    data: any;
    authVerified: boolean;
    authError?: string;
  } | null> {
    if (!isSupabaseConfigured || !supabase) return null;

    const trimmedEmail = email.toLowerCase().trim();
    let data: any = null;
    let error: any = null;

    try {
      const response = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password: passwordPlain
      });
      data = response.data;
      error = response.error;
    } catch (err) {
      console.error("Falha ao autenticar no Supabase Auth:", err);
      return {
        role: fallbackRole,
        email: trimmedEmail,
        password: "",
        data: null,
        authVerified: false,
        authError: err instanceof Error ? err.message : "Nao foi possivel conectar ao Supabase Auth."
      };
    }

    if (error || !data.user) {
      console.error("Supabase Auth recusou o login:", error);
      return {
        role: fallbackRole,
        email: trimmedEmail,
        password: "",
        data: null,
        authVerified: false,
        authError: error?.message || "Email ou senha invalidos no Supabase Auth."
      };
    }

    const metadata = data.user.user_metadata || {};
    const metadataRole = metadata.role === "cliente" || metadata.role === "fornecedor"
      ? metadata.role
      : fallbackRole;

    const phone = metadata.telefone || metadata.phone || data.user.phone || "";
    const address = metadata.endereco || metadata.address || metadata.location || "";

    const mappedData = metadataRole === "fornecedor"
      ? {
          nomeGaragem: metadata.nomeGaragem || metadata.nome_garagem || metadata.garage_name || metadata.nome_completo || metadata.full_name || metadata.name || trimmedEmail,
          nomeProprietario: metadata.nomeProprietario || metadata.nome_proprietario || metadata.owner_name || metadata.full_name || metadata.name || trimmedEmail,
          email: trimmedEmail,
          telefone: phone,
          endereco: address
        }
      : {
          nomeCompleto: metadata.nomeCompleto || metadata.nome_completo || metadata.full_name || metadata.name || trimmedEmail,
          email: trimmedEmail,
          telefone: phone,
          endereco: address
        };

    const payload = {
      role: metadataRole,
      email: trimmedEmail,
      password: "supabase_auth_verified",
      data: mappedData,
      authVerified: true
    };

    localStorage.setItem(`vintago_profile_${trimmedEmail}`, JSON.stringify(payload));
    return payload;
  },

  // Emergency Requests (SOS Warnings) persistence
  async getEmergencyRequests(): Promise<EmergencyRequest[]> {
    const deletedRaw = localStorage.getItem("vintago_deleted_emergencies");
    const deletedIds: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];

    let listToReturn: EmergencyRequest[] = [];

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("emergency_requests")
          .select("*")
          .eq("is_active", true)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const list: EmergencyRequest[] = (data || []).map(r => ({
          id: r.id,
          companyName: r.company_name,
          categoryName: r.category_name,
          categoryId: r.category_id,
          itemDescription: r.item_description,
          address: r.address,
          timestamp: r.timestamp,
          lat: Number(r.latitude),
          lng: Number(r.longitude),
          creatorEmail: r.creator_email || ""
        }));
        localStorage.setItem("vintago_emergencies", JSON.stringify(list));
        listToReturn = list;
      } catch (err) {
        console.error("⚠️ Falha ao carregar emergências do Supabase, usando locais...", err);
        const raw = localStorage.getItem("vintago_emergencies");
        listToReturn = raw ? JSON.parse(raw) : [];
      }
    } else {
      const raw = localStorage.getItem("vintago_emergencies");
      if (!raw) {
        const defaultEmergencies: EmergencyRequest[] = [
          {
            id: "sos-demo-1",
            companyName: "Noiva Amanda & Daniel",
            categoryName: "Clássicos dos Anos 20-50",
            categoryId: "classicos",
            itemDescription: "O motor do Chrysler Windsor 1947 falhou na subida próximo à Sociedade Harmonia-Lyra no América! Precisamos de outro carro clássico urgente!",
            address: "América, Joinville - SC",
            timestamp: "Há 12 min",
            lat: -26.2891,
            lng: -48.8492,
            creatorEmail: ""
          },
          {
            id: "sos-demo-2",
            companyName: "Noivos Aline & Neto",
            categoryName: "Conversíveis Românticos",
            categoryId: "conversivel",
            itemDescription: "Pneu rasgado a caminho do buffet ao ar livre no morro da Lagoa da Conceição! Alguém com Mustang ou Bel Air livre para mandar agora?",
            address: "Lagoa da Conceição, Florianópolis - SC",
            timestamp: "Há 28 min",
            lat: -27.5852,
            lng: -48.4651,
            creatorEmail: ""
          }
        ];
        localStorage.setItem("vintago_emergencies", JSON.stringify(defaultEmergencies));
        listToReturn = defaultEmergencies;
      } else {
        try {
          listToReturn = JSON.parse(raw);
        } catch {
          listToReturn = [];
        }
      }
    }

    return listToReturn.filter(r => !deletedIds.includes(r.id));
  },

  async saveEmergencyRequest(req: EmergencyRequest): Promise<EmergencyRequest[]> {
    const deletedRaw = localStorage.getItem("vintago_deleted_emergencies");
    let deletedIds: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
    if (deletedIds.includes(req.id)) {
      deletedIds = deletedIds.filter(id => id !== req.id);
      localStorage.setItem("vintago_deleted_emergencies", JSON.stringify(deletedIds));
    }

    const list = await this.getEmergencyRequests();
    const index = list.findIndex(r => r.id === req.id);
    if (index !== -1) {
      list[index] = req;
    } else {
      list.unshift(req);
    }
    localStorage.setItem("vintago_emergencies", JSON.stringify(list));

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from("emergency_requests")
          .upsert({
            id: req.id,
            company_name: req.companyName,
            category_name: req.categoryName,
            category_id: req.categoryId,
            item_description: req.itemDescription,
            address: req.address,
            timestamp: req.timestamp,
            latitude: req.lat,
            longitude: req.lng,
            is_active: true,
            creator_email: req.creatorEmail || null
          });
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "emergency_requests");
      }
    }

    return list;
  },

  async deleteEmergencyRequest(id: string): Promise<EmergencyRequest[]> {
    const deletedRaw = localStorage.getItem("vintago_deleted_emergencies");
    const deletedIds: string[] = deletedRaw ? JSON.parse(deletedRaw) : [];
    if (!deletedIds.includes(id)) {
      deletedIds.push(id);
      localStorage.setItem("vintago_deleted_emergencies", JSON.stringify(deletedIds));
    }

    const list = await this.getEmergencyRequests();
    const filtered = list.filter(r => r.id !== id);
    localStorage.setItem("vintago_emergencies", JSON.stringify(filtered));

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from("emergency_requests")
          .update({ is_active: false })
          .eq("id", id);
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "emergency_requests");
      }
    }

    return await this.getEmergencyRequests();
  },

  async getPaymentMethods(email: string): Promise<any[]> {
    const trimmed = email.toLowerCase().trim();
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("payment_methods")
          .select("*")
          .eq("user_email", trimmed);
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.error("Erro no Supabase getPaymentMethods:", err);
      }
    }
    const key = `vintago_payment_methods_${trimmed}`;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  },

  async savePaymentMethod(email: string, method: any): Promise<void> {
    const trimmed = email.toLowerCase().trim();
    const list = await this.getPaymentMethods(trimmed);
    const index = list.findIndex(c => c.id === method.id);
    if (index !== -1) {
      list[index] = method;
    } else {
      list.push(method);
    }
    localStorage.setItem(`vintago_payment_methods_${trimmed}`, JSON.stringify(list));

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from("payment_methods")
          .upsert({
            id: method.id,
            user_email: trimmed,
            card_holder: method.card_holder,
            card_number_masked: method.card_number_masked,
            expiration_date: method.expiration_date,
            brand: method.brand
          });
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "payment_methods");
      }
    }
  },

  async getReservations(): Promise<any[]> {
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("reservations")
          .select("*");
        if (error) throw error;
        return (data || []).map(r => ({
          id: r.id,
          client_email: r.client_email,
          supplier_id: r.supplier_id,
          item_id: r.item_id,
          reserved_dates: r.reserved_dates,
          base_price: Number(r.base_price),
          freight_price: Number(r.freight_price),
          site_fee: Number(r.site_fee),
          total_price: Number(r.total_price),
          payment_method_id: r.payment_method_id,
          status: r.status,
          created_at: r.created_at
        }));
      } catch (err) {
        console.error("Erro no Supabase getReservations:", err);
      }
    }
    const raw = localStorage.getItem("vintago_reservations");
    return raw ? JSON.parse(raw) : [];
  },

  async saveReservation(res: any): Promise<void> {
    const list = await this.getReservations();
    const index = list.findIndex(r => r.id === res.id);
    if (index !== -1) {
      list[index] = res;
    } else {
      list.push(res);
    }
    localStorage.setItem("vintago_reservations", JSON.stringify(list));

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from("reservations")
          .upsert({
            id: res.id,
            client_email: res.client_email,
            supplier_id: res.supplier_id,
            item_id: res.item_id,
            reserved_dates: res.reserved_dates,
            base_price: res.base_price,
            freight_price: res.freight_price,
            site_fee: res.site_fee,
            total_price: res.total_price,
            payment_method_id: res.payment_method_id,
            status: res.status
          });
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "reservations");
      }
    }
  },

  async getChatMessages(user1: string, user2: string): Promise<any[]> {
    const email1 = user1.toLowerCase().trim();
    const email2 = user2.toLowerCase().trim();

    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("chat_messages")
          .select("*")
          .or(`and(sender_email.eq.${email1},receiver_email.eq.${email2}),and(sender_email.eq.${email2},receiver_email.eq.${email1})`)
          .order("created_at", { ascending: true });
        if (error) throw error;
        return (data || []).map(m => ({
          id: m.id,
          sender_email: m.sender_email,
          receiver_email: m.receiver_email,
          message: m.message,
          item_id: m.item_id,
          selected_dates: m.selected_dates,
          created_at: m.created_at
        }));
      } catch (err) {
        console.error("Erro no Supabase getChatMessages:", err);
      }
    }
    const raw = localStorage.getItem("vintago_chat_messages");
    const all: any[] = raw ? JSON.parse(raw) : [];
    return all.filter(m => 
      (m.sender_email.toLowerCase().trim() === email1 && m.receiver_email.toLowerCase().trim() === email2) ||
      (m.sender_email.toLowerCase().trim() === email2 && m.receiver_email.toLowerCase().trim() === email1)
    ).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  },

  async sendChatMessage(msg: any): Promise<void> {
    const raw = localStorage.getItem("vintago_chat_messages");
    const all: any[] = raw ? JSON.parse(raw) : [];
    all.push(msg);
    localStorage.setItem("vintago_chat_messages", JSON.stringify(all));

    if (isSupabaseConfigured && supabase) {
      try {
        const { error } = await supabase
          .from("chat_messages")
          .upsert({
            id: msg.id,
            sender_email: msg.sender_email.toLowerCase().trim(),
            receiver_email: msg.receiver_email.toLowerCase().trim(),
            message: msg.message,
            item_id: msg.item_id || null,
            selected_dates: msg.selected_dates || []
          });
        if (error) throw error;
      } catch (err) {
        handleSupabaseError(err, "chat_messages");
      }
    }
  },

  async getAllUserMessages(email: string): Promise<any[]> {
    const trimmed = email.toLowerCase().trim();
    if (isSupabaseConfigured && supabase) {
      try {
        const { data, error } = await supabase
          .from("chat_messages")
          .select("*")
          .or(`sender_email.eq.${trimmed},receiver_email.eq.${trimmed}`);
        if (error) throw error;
        return data || [];
      } catch (err) {
        console.error("Erro no Supabase getAllUserMessages:", err);
      }
    }
    const raw = localStorage.getItem("vintago_chat_messages");
    const all: any[] = raw ? JSON.parse(raw) : [];
    return all.filter(m => 
      m.sender_email.toLowerCase().trim() === trimmed || 
      m.receiver_email.toLowerCase().trim() === trimmed
    );
  }
};
