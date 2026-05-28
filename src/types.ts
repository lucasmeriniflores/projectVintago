export interface Category {
  id: string;
  name: string;
  iconName: string;
  description: string;
}

export interface CatalogItem {
  id?: string;
  supplierId?: string;
  name: string;
  category: string; 
  year: number | string;
  photos: string[]; 
  price: string; 
  immediateAvailable: boolean; 
  reservedDates: string[]; 
  description?: string;
}

export interface Review {
  id: string;
  supplierId?: string;
  author: string;
  company: string; 
  rating: number;
  comment: string;
  date: string;
}

export interface Supplier {
  id: string;
  name: string; 
  ownerName: string;
  location: string;
  contactEmail: string;
  contactPhone: string;
  logo: string;
  lat: number;
  lng: number;
  rating: number;
  reviewsCount: number;
  fastDelivery: boolean; 
  deliveryTime: string;
  minOrderValue?: number;
  whatsappUrl?: string;
  description: string;
  verified: boolean;
  catalogItems: CatalogItem[];
  reviews: Review[];
}

export interface EmergencyRequest {
  id: string;
  companyName: string; 
  categoryName: string; 
  categoryId: string;
  itemDescription: string; 
  address: string; 
  timestamp: string;
  lat: number;
  lng: number;
  creatorEmail?: string; 
}

export interface ClienteProfile {
  nomeCompleto: string;
  email: string;
  telefone: string;
  endereco: string; 
}

export interface FornecedorProfile {
  nomeGaragem: string;
  nomeProprietario: string;
  email: string;
  telefone: string;
  endereco: string; 
}

export interface UserSession {
  userType: "cliente" | "fornecedor" | null;
  password?: string;
  clienteData: ClienteProfile | null;
  fornecedorData: FornecedorProfile | null;
}
