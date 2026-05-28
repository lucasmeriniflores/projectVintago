import React, { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  Search, SlidersHorizontal, Package, Award, Sun, Crown, Camera, Zap, Shield,
  X, Plus, Clock, Star, MapPin, AlertCircle, CheckCircle2, RefreshCw, Send, 
  User, LogOut, CreditCard, Lock, UserPlus, Check, AlertTriangle, Users, Map, Calendar, Eye,
  UploadCloud, Trash2
} from "lucide-react";

import { CATEGORIES } from "./data";
import { dbRepo, resolveLocationCoordinates } from "./lib/dbRepo";
import { isSupabaseConfigured, uploadVehiclePhoto } from "./lib/supabase";
import { Supplier, CatalogItem, UserSession, ClienteProfile, FornecedorProfile, EmergencyRequest } from "./types";
import { SupplierCard } from "./components/SupplierCard";
import { SupplierDetailModal } from "./components/SupplierDetailModal";
import { SOSRequestModal } from "./components/SOSRequestModal";
import { SupplierSOSModal } from "./components/SupplierSOSModal";
import { EmergencyMap } from "./components/EmergencyMap";
import { ChatWidget } from "./components/ChatWidget";
import { PaymentModal } from "./components/PaymentModal";

const DYNAMIC_CAROUSEL_ADS = [
  {
    title: "Noivo que sumiu? No Vintago, o único que engasga é o motor do Opala 1974!",
    desc: "Se o seu amor é clássico, por que chegar ao altar num automóvel comum de aplicativo? Garanta o carro dos seus sonhos e evite surpresas indesejadas no grande dia.",
    tag: "Trocadilhos & Motores V8",
    bg: "bg-white"
  },
  {
    title: "Atraso a caminho do altar? Acione nosso socorro SOS de backup instantâneo!",
    desc: "Nosso inovador Alerta SOS de Emergência conecta seu casamento com frotas reservas em bairros vizinhos para que nenhum imprevisto roube o seu grande Sim.",
    tag: "SOS Casamento Perfeito",
    bg: "bg-white"
  },
  {
    title: "Locação direta direto com colecionadores: O charme clássico livre de comissões!",
    desc: "Converse cara-a-cara com os proprietários das maiores garagens catarinenses e sulistas, consulte calendários de reserva em tempo real e agende seu test-drive personalizado.",
    tag: "Coleção & Placas Pretas",
    bg: "bg-white"
  }
];

function getInitials(name: string): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function App() {
  const [isLoading, setIsLoading] = useState(true);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [emergencyRequests, setEmergencyRequests] = useState<EmergencyRequest[]>([]);
  const [activeAdIndex, setActiveAdIndex] = useState(0);
  
  const [reservations, setReservations] = useState<any[]>([]);
  const [externalActiveChat, setExternalActiveChat] = useState<{ supplierEmail: string; item?: CatalogItem; dates?: string[] } | null>(null);
  const [activePayment, setActivePayment] = useState<{ item: CatalogItem; dates: string[]; supplier: Supplier } | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [session, setSession] = useState<UserSession>({
    userType: null,
    clienteData: null,
    fornecedorData: null
  });


  const visibleEmergencyRequests = useMemo(() => {
    if (session.userType === "fornecedor") {
      return emergencyRequests;
    }
    if (session.userType === "cliente" && session.clienteData?.email) {
      return emergencyRequests.filter(req => req.creatorEmail === session.clienteData?.email);
    }
    return []; 
  }, [emergencyRequests, session]);

  const [showSidebar, setShowSidebar] = useState(false);
  const [showSignUpModal, setShowSignUpModal] = useState<"cliente" | "fornecedor" | null>(null);
  const [activeTabSidebar, setActiveTabSidebar] = useState<"perfil" | "planos" | "produtos">("perfil");
  const [actionWarning, setActionWarning] = useState<{ type: "sos" | "anunciar"; message: string } | null>(null);
  const [activeRoute, setActiveRoute] = useState<"hub" | "perfil" | "planos" | "produtos" | "sos_dashboard" | "meus_alugueis">("hub");

  const [activeSupplierId, setActiveSupplierId] = useState<string | null>(null);
  const [showSOSModal, setShowSOSModal] = useState(false);
  const [showSupplierSOSModal, setShowSupplierSOSModal] = useState(false);
  const [selectedEmergencyRequestId, setSelectedEmergencyRequestId] = useState<string | null>(null);

  const [lookupEmail, setLookupEmail] = useState("");
  const [lookupPassword, setLookupPassword] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [isLookingUp, setIsLookingUp] = useState(false);

  const [cliNome, setCliNome] = useState("");
  const [cliEmail, setCliEmail] = useState("");
  const [cliPassword, setCliPassword] = useState("");
  const [cliTelefone, setCliTelefone] = useState("");
  const [cliLocalizacao, setCliLocalizacao] = useState("");

  const [supNomeGaragem, setSupNomeGaragem] = useState("");
  const [supNomeProprietario, setSupNomeProprietario] = useState("");
  const [supEmail, setSupEmail] = useState("");
  const [supPassword, setSupPassword] = useState("");
  const [supTelefone, setSupTelefone] = useState("");
  const [supLocalizacao, setSupLocalizacao] = useState("");
  const [supSecurityCode, setSupSecurityCode] = useState("");

  const [vehName, setVehName] = useState("");
  const [vehCategory, setVehCategory] = useState("classicos");
  const [vehYear, setVehYear] = useState<number>(1965);
  const [vehPrice, setVehPrice] = useState("");
  const [vehPhotos, setVehPhotos] = useState<string[]>(["", "", ""]);
  const [uploadProgress, setUploadProgress] = useState<number[]>([0, 0, 0]);
  const [uploading, setUploading] = useState<boolean[]>([false, false, false]);

  const handlePhotoUploadSlot = async (slotIndex: number, file: File | null) => {
    if (!file) return;

    const updatedUploading = [...uploading];
    updatedUploading[slotIndex] = true;
    setUploading(updatedUploading);

    const updatedProgress = [...uploadProgress];
    updatedProgress[slotIndex] = 10;
    setUploadProgress(updatedProgress);

    if (isSupabaseConfigured) {
      try {
        const publicUrl = await uploadVehiclePhoto(file);
        
        setVehPhotos(prev => {
          const clone = [...prev];
          clone[slotIndex] = publicUrl;
          return clone;
        });

        setUploading(prev => {
          const clone = [...prev];
          clone[slotIndex] = false;
          return clone;
        });

        setUploadProgress(prev => {
          const clone = [...prev];
          clone[slotIndex] = 100;
          return clone;
        });
        
      } catch (error: any) {
        console.error("Erro no upload do Supabase:", error);
        setVehicleError(`Falha ao subir imagem para seu bucket 'vehicles' do Supabase. Verifique se o bucket existe como Público no Storage de seu painel do Supabase. Erro: ${error.message || error}`);
        
        setUploading(prev => {
          const clone = [...prev];
          clone[slotIndex] = false;
          return clone;
        });
      }
    } else {
      let val = 10;
      const interval = setInterval(() => {
        val += 30;
        if (val >= 100) {
          clearInterval(interval);
          
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64String = reader.result as string;
            setVehPhotos(prev => {
              const clone = [...prev];
              clone[slotIndex] = base64String;
              return clone;
            });

            setUploading(prev => {
              const clone = [...prev];
              clone[slotIndex] = false;
              return clone;
            });

            setUploadProgress(prev => {
              const clone = [...prev];
              clone[slotIndex] = 100;
              return clone;
            });
          };
          reader.readAsDataURL(file);
        } else {
          setUploadProgress(prev => {
            const clone = [...prev];
            clone[slotIndex] = val;
            return clone;
          });
        }
      }, 150);
    }
  };

  const handleRemovePhotoSlot = (slotIndex: number) => {
    setVehPhotos(prev => {
      const clone = [...prev];
      clone[slotIndex] = "";
      return clone;
    });
    setUploadProgress(prev => {
      const clone = [...prev];
      clone[slotIndex] = 0;
      return clone;
    });
  };

  const [vehImmediate, setVehImmediate] = useState(true);
  const [vehReservedDates, setVehReservedDates] = useState<string[]>([]);
  const [editingVehicleIndex, setEditingVehicleIndex] = useState<number | null>(null);
  const [vehicleError, setVehicleError] = useState("");
  const [editedSuccess, setEditedSuccess] = useState(false);

  const [currentMonthOwner, setCurrentMonthOwner] = useState(5);
  const currentYearOwner = 2026;
  const ownerMonthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const getDaysInOwnerMonth = () => {
    return new Date(currentYearOwner, currentMonthOwner + 1, 0).getDate();
  };

  const getOwnerStartDayOffset = () => {
    const jsDay = new Date(currentYearOwner, currentMonthOwner, 1).getDay();
    return (jsDay + 6) % 7;
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setActiveAdIndex(prev => (prev + 1) % DYNAMIC_CAROUSEL_ADS.length);
    }, 8000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    setIsLoading(true);
    try {
      const dbSups = await dbRepo.getSuppliers();
      setSuppliers(dbSups);
      const dbEmergencies = await dbRepo.getEmergencyRequests();
      setEmergencyRequests(dbEmergencies);
      const dbReservations = await dbRepo.getReservations();
      setReservations(dbReservations);
    } catch (e) {
      console.error("Erro ao carregar dados do Vintago:", e);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelReservation = async (reservation: any) => {
    if (window.confirm("Deseja realmente cancelar esta locação e liberar as datas no calendário?")) {
      const updatedRes = { ...reservation, status: "cancelado" };
      await dbRepo.saveReservation(updatedRes);
      
      const sup = suppliers.find(s => s.id === reservation.supplier_id);
      if (sup) {
        const item = sup.catalogItems.find(c => c.id === reservation.item_id);
        if (item) {
          const updatedDates = item.reservedDates.filter(d => !reservation.reserved_dates.includes(d));
          const updatedCatalog = sup.catalogItems.map(c => 
            c.id === item.id ? { ...c, reservedDates: updatedDates } : c
          );
          const updatedSup = { ...sup, catalogItems: updatedCatalog };
          await dbRepo.saveSupplier(updatedSup);
        }
      }
      await loadData();
    }
  };

  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  useEffect(() => {
    loadData();
    
    const handleUpdate = () => {
      dbRepo.getEmergencyRequests().then(alerts => setEmergencyRequests(alerts));
    };
    window.addEventListener("vintago_sos_updated", handleUpdate);
    return () => window.removeEventListener("vintago_sos_updated", handleUpdate);
  }, []);

  useEffect(() => {
    if (session.userType === "fornecedor" && session.fornecedorData) {
      const emailId = session.fornecedorData.email;
      const myGarage = suppliers.find(s => s.contactEmail === emailId);
      if (myGarage) {
        dbRepo.saveSupplier(myGarage).catch(e => console.error(e));
      }
    }
  }, [suppliers, session]);

  const handleLogOut = () => {
    setSession({ userType: null, clienteData: null, fornecedorData: null });
    setShowSidebar(false);
    setActiveRoute("hub");
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lookupEmail.trim() || !lookupPassword.trim()) {
      setLookupError("Preencha todos os campos.");
      return;
    }
    setLookupError("");
    setIsLookingUp(true);

    try {
      const selectedRole = showSignUpModal === "cliente" ? "cliente" : "fornecedor";
      const profile = await dbRepo.getUserProfile(lookupEmail)
        || await dbRepo.signInSupabaseUser(lookupEmail, lookupPassword, selectedRole);
      if (profile) {
        if (profile.authError) {
          setLookupError(`Erro no Supabase Auth: ${profile.authError}`);
          setIsLookingUp(false);
          return;
        }

        const { hashPassword } = await import("./lib/dbRepo");
        const hashedInput = await hashPassword(lookupPassword);
        const expectedHash = "sha256_" + hashedInput;
        const savedPassword = String(profile.password || "");

        const passwordMatched = 
          profile.authVerified === true ||
          savedPassword === expectedHash || 
          savedPassword === lookupPassword || 
          savedPassword.includes(lookupPassword) ||
          savedPassword.endsWith(lookupPassword);

        if (!passwordMatched) {
          setLookupError("Senha de segurança incorreta. Tente novamente.");
          setIsLookingUp(false);
          return;
        }

        if (profile.role === "cliente") {
          setSession({
            userType: "cliente",
            password: lookupPassword,
            clienteData: profile.data,
            fornecedorData: null
          });
        } else {
          setSession({
            userType: "fornecedor",
            password: lookupPassword,
            clienteData: null,
            fornecedorData: profile.data
          });
        }
        setShowSignUpModal(null);
        setLookupEmail("");
        setLookupPassword("");
      } else {
        setLookupError("Nenhum cadastro encontrado para este e-mail. Preencha a Ficha rápida abaixo para criar sua conta!");
      }
    } catch (e) {
      console.error(e);
      const message = e instanceof Error ? e.message : "erro desconhecido";
      setLookupError(`Falha ao conectar com o perfil do Supabase: ${message}`);
    } finally {
      setIsLookingUp(false);
    }
  };

  const handleClientSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliNome || !cliEmail || !cliPassword || !cliTelefone || !cliLocalizacao) {
      setLookupError("Preencha todos os campos obrigatórios.");
      return;
    }

    const data: ClienteProfile = {
      nomeCompleto: cliNome,
      email: cliEmail,
      telefone: cliTelefone,
      endereco: cliLocalizacao
    };

    try {
      await dbRepo.saveUserProfile("cliente", cliEmail, cliPassword, data);
      setSession({
        userType: "cliente",
        password: cliPassword,
        clienteData: data,
        fornecedorData: null
      });

      // Clear fields
      setCliNome("");
      setCliEmail("");
      setCliPassword("");
      setCliTelefone("");
      setCliLocalizacao("");
      setShowSignUpModal(null);
    } catch (e: any) {
      console.error(e);
      setLookupError("Erro ao cadastrar cliente: " + (e.message || e));
    }
  };

  const handleSupplierSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supNomeGaragem || !supNomeProprietario || !supEmail || !supPassword || !supTelefone || !supLocalizacao || !supSecurityCode) {
      setLookupError("Preencha todos os campos obrigatórios.");
      return;
    }

    if (supSecurityCode.trim() !== "NEV27") {
      setLookupError("Código de fornecedor incorreto. Cadastro bloqueado.");
      return;
    }

    const data: FornecedorProfile = {
      nomeGaragem: supNomeGaragem,
      nomeProprietario: supNomeProprietario,
      email: supEmail,
      telefone: supTelefone,
      endereco: supLocalizacao
    };

    try {
      await dbRepo.saveUserProfile("fornecedor", supEmail, supPassword, data);
      
      const formattedId = `sup-${supEmail.replace(/[^a-zA-Z0-9]/g, "-")}`;
      const resolvedCoords = resolveLocationCoordinates(supLocalizacao);
      const newGarageRecord: Supplier = {
        id: formattedId,
        name: supNomeGaragem,
        ownerName: supNomeProprietario,
        location: supLocalizacao,
        contactEmail: supEmail,
        contactPhone: supTelefone,
        logo: "🏢",
        lat: resolvedCoords.lat,
        lng: resolvedCoords.lng,
        rating: 5.0,
        reviewsCount: 0,
        fastDelivery: true,
        deliveryTime: "45 min",
        description: `Bem-vindo a ${supNomeGaragem}! Coleção clássica de alto padrão, homologada e disponível para casamentos e frotas cerimoniais na região Sul. Fale conosco pelo WhatsApp diretamento.`,
        verified: true,
        catalogItems: [],
        reviews: []
      };

      await dbRepo.saveSupplier(newGarageRecord);
      
      setSession({
        userType: "fornecedor",
        password: supPassword,
        clienteData: null,
        fornecedorData: data
      });

      setSuppliers(prev => [newGarageRecord, ...prev]);

      setSupNomeGaragem("");
      setSupNomeProprietario("");
      setSupEmail("");
      setSupPassword("");
      setSupTelefone("");
      setSupLocalizacao("");
      setSupSecurityCode("");
      setShowSignUpModal(null);
    } catch (e: any) {
      console.error(e);
      setLookupError("Erro ao cadastrar garagem: " + (e.message || e));
    }
  };

  const handleVehicleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVehicleError("");

    if (!vehName.trim()) {
      setVehicleError("O nome do veículo é obrigatório.");
      return;
    }
    if (!vehPrice.trim()) {
      setVehicleError("Informe o preço base do aluguel.");
      return;
    }
    
    const activePhotos = vehPhotos.filter(p => p.trim() !== "");
    if (activePhotos.length < 3) {
      setVehicleError("É necessário cadastrar no mínimo 3 fotos do veículo clássico (estética lateral, traseira e cabine interna) para controle de qualidade.");
      return;
    }

    if (session.userType !== "fornecedor" || !session.fornecedorData) {
      setVehicleError("Apenas proprietários autenticados podem publicar carros.");
      return;
    }

    const emailId = session.fornecedorData.email;
    const formattedId = `sup-${emailId.replace(/[^a-zA-Z0-9]/g, "-")}`;

    const matchedGarage = suppliers.find(s => s.id === formattedId);
    if (!matchedGarage) {
      setVehicleError("Perfil comercial da garagem correspondente não encontrado. Certifique-se de que se cadastrou.");
      return;
    }

    const newVehicle: CatalogItem = {
      id: `car-${Date.now()}`,
      supplierId: formattedId,
      name: vehName,
      category: vehCategory,
      year: vehYear || 1965,
      photos: activePhotos,
      price: vehPrice.startsWith("R$") ? vehPrice : `R$ ${vehPrice}`,
      immediateAvailable: vehImmediate,
      reservedDates: vehReservedDates,
      description: `Belíssimo modelo de ${vehName} ano ${vehYear}. Perfeito estado físico para noivas e formandos com motoristas corteses.`
    };

    const currentCatalog = matchedGarage.catalogItems ? [...matchedGarage.catalogItems] : [];

    if (editingVehicleIndex !== null) {
      currentCatalog[editingVehicleIndex] = newVehicle;
    } else {
      currentCatalog.unshift(newVehicle);
    }

    const updatedGarage: Supplier = {
      ...matchedGarage,
      fastDelivery: currentCatalog.some(item => item.immediateAvailable),
      catalogItems: currentCatalog
    };

    setSuppliers(prev => prev.map(s => s.id === formattedId ? updatedGarage : s));
    dbRepo.saveSupplier(updatedGarage).then(() => {
      setEditedSuccess(true);
      setTimeout(() => setEditedSuccess(false), 2500);
      
      setVehName("");
      setVehPrice("");
      setVehCategory("classicos");
      setVehYear(1968);
      setVehReservedDates([]);
      setEditingVehicleIndex(null);
    }).catch(err => {
      console.error(err);
      setVehicleError("Erro no banco de dados.");
    });
  };

  const handleToggleBookingDate = (day: number) => {
    const monthStr = (currentMonthOwner + 1).toString().padStart(2, "0");
    const formattedDate = `2026-${monthStr}-${day.toString().padStart(2, "0")}`;
    setVehReservedDates(prev => {
      if (prev.includes(formattedDate)) {
        return prev.filter(d => d !== formattedDate);
      } else {
        return [...prev, formattedDate];
      }
    });
  };

  const activeSupplier = useMemo(() => {
    return suppliers.find(s => s.id === activeSupplierId) || null;
  }, [suppliers, activeSupplierId]);

  const handleSOSSubmit = (categoryId: string, itemDescription: string) => {
    const companyName = session.userType === "cliente"
      ? (session.clienteData?.nomeCompleto || "Noivos do Evento")
      : "Noivos Afetados";

    const addressStr = session.userType === "cliente"
      ? (session.clienteData?.endereco || "América, Joinville - SC")
      : "Centro, Joinville - SC";

    const catObj = CATEGORIES.find(c => c.id === categoryId);
    const categoryName = catObj ? catObj.name : "Geral Clássicos";

    const resolvedCoords = resolveLocationCoordinates(addressStr);

    const newSOSAlert: EmergencyRequest = {
      id: `sos-user-${Date.now()}`,
      companyName,
      categoryName,
      categoryId,
      itemDescription,
      address: addressStr,
      timestamp: "Agora mesmo",
      lat: resolvedCoords.lat + (Math.random() - 0.5) * 0.003,
      lng: resolvedCoords.lng + (Math.random() - 0.5) * 0.003,
      creatorEmail: session.userType === "cliente" ? (session.clienteData?.email || "") : ""
    };

    setEmergencyRequests(prev => [newSOSAlert, ...prev]);
    dbRepo.saveEmergencyRequest(newSOSAlert).catch(e => console.error(e));

    setSelectedCategories([categoryId]);
    setEmergencyOnly(true);
    setShowSOSModal(false);
  };

  const handleEditVehiclePreset = (index: number, car: CatalogItem) => {
    setEditingVehicleIndex(index);
    setVehName(car.name);
    setVehPrice(car.price);
    setVehCategory(car.category);
    setVehYear(Number(car.year) || 1968);
    setVehImmediate(car.immediateAvailable);
    setVehReservedDates(car.reservedDates || []);
    setVehPhotos(car.photos && car.photos.length >= 3 ? car.photos : [
      "https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=600&q=80",
      "https://images.unsplash.com/photo-1584345604476-8ec5e788cfa4?auto=format&fit=crop&w=600&q=80"
    ]);
  };

  const handleDeleteVehiclePreset = (index: number) => {
    if (window.confirm("Deseja realmente excluir este veículo da frota da sua garagem?")) {
      if (session.userType !== "fornecedor" || !session.fornecedorData) return;
      const emailId = session.fornecedorData.email;
      const formattedId = `sup-${emailId.replace(/[^a-zA-Z0-9]/g, "-")}`;
      const matched = suppliers.find(s => s.id === formattedId);
      if (!matched) return;

      const updatedCatalog = matched.catalogItems.filter((_, idx) => idx !== index);
      const updatedGarage = {
        ...matched,
        catalogItems: updatedCatalog,
        fastDelivery: updatedCatalog.some(item => item.immediateAvailable)
      };

      setSuppliers(prev => prev.map(s => s.id === formattedId ? updatedGarage : s));
      dbRepo.saveSupplier(updatedGarage).then(() => {
        alert("Veículo clássico excluído da sua frota com sucesso!");
      });
    }
  };

  const filteredSuppliers = useMemo(() => {
    return suppliers.filter(sup => {
      if (!sup.catalogItems || sup.catalogItems.length === 0) {
        return false;
      }

      const matchesSearch = searchQuery.trim() === "" ||
        sup.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sup.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        sup.catalogItems.some(i => i.name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesCategory = selectedCategories.length === 0 || 
        selectedCategories.includes(sup.category) ||
        sup.catalogItems.some(car => selectedCategories.includes(car.category));

      const matchesEmergency = !emergencyOnly || sup.fastDelivery;

      return matchesSearch && matchesCategory && matchesEmergency;
    });
  }, [suppliers, searchQuery, selectedCategories, emergencyOnly]);

  const visibleSuppliers = useMemo(() => {
    return filteredSuppliers.slice(0, visibleCount);
  }, [filteredSuppliers, visibleCount]);

  const activeFiltersCount = selectedCategories.length + (searchQuery ? 1 : 0) + (emergencyOnly ? 1 : 0);

  const resetFilters = () => {
    setSearchQuery("");
    setSelectedCategories([]);
    setEmergencyOnly(false);
  };

  const renderCategoryIcon = (icon: string, className: string = "w-4 h-4") => {
    switch (icon) {
      case "Award": return <Award className={className} />;
      case "Sun": return <Sun className={className} />;
      case "Crown": return <Crown className={className} />;
      case "Camera": return <Camera className={className} />;
      case "Zap": return <Zap className={className} />;
      case "Shield": return <Shield className={className} style={{ color: "#C6A56B" }} />;
      default: return <Award className={className} />;
    }
  };

  return (
    <div className="min-h-screen bg-brand-cream text-brand-charcoal font-sans flex flex-col justify-between selection:bg-brand-charcoal selection:text-white">
      
      <header className="sticky top-4 z-40 max-w-7xl w-full mx-auto px-4">
        <div className="ios-island px-5 py-4 rounded-[26px] border border-[#C6A56B]/20 shadow-sm flex items-center justify-between">
          
          <div 
            onClick={() => setActiveRoute("hub")}
            className="flex items-center gap-2.5 cursor-pointer hover:opacity-90 active:scale-98 transition-transform select-none"
          >
            <img 
              src="/images/logo.png" 
              alt="Vintago Logo" 
              className="h-10 sm:h-11 w-auto object-contain" 
            />
          </div>

          <div className="flex items-center gap-2.5">
            {session.userType === null ? (
              <div className="flex items-center gap-2.5">
                <button 
                  onClick={() => setShowSignUpModal("cliente")}
                  className="bg-brand-teal hover:bg-[#158C91] text-white font-extrabold text-[11px] sm:text-xs py-2.5 px-4 rounded-full border-none transition-all active:scale-95 cursor-pointer uppercase tracking-wider shadow-xs"
                >
                  Seja um Cliente
                </button>
                <button 
                  onClick={() => setShowSignUpModal("fornecedor")}
                  className="bg-brand-charcoal hover:bg-neutral-800 text-brand-cream font-extrabold text-[11px] sm:text-xs py-2.5 px-4 rounded-full border-none transition-all active:scale-95 cursor-pointer uppercase tracking-wider"
                >
                  Seja um Fornecedor
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => {
                    if (session.userType !== "fornecedor") {
                      setActionWarning({
                        type: "anunciar",
                        message: "Sua conta atual está registrada como Cliente. Apenas contas de proprietários de garagem (Fornecedores) podem anunciar veículos clássicos no feed geral. Crie um perfil de fornecedor para poder anunciar!"
                      });
                    } else {
                      setActiveRoute("produtos");
                    }
                  }}
                  className="bg-brand-teal hover:bg-[#158C91] text-white font-bold text-xs py-2.5 px-4 rounded-full border-none transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Anunciar Frota</span>
                </button>

                {session.userType !== "fornecedor" && (
                  <button 
                    onClick={() => setShowSOSModal(true)}
                    className="w-10 h-10 rounded-full bg-rose-50 text-brand-red hover:bg-rose-100 flex items-center justify-center border border-rose-200 pointer active:scale-95 transition-all relative cursor-pointer"
                    title="Disparar Emergência SOS de Backup"
                  >
                    <span className="text-[10px] font-black tracking-tighter">SOS</span>
                    <span className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-brand-red rounded-full border border-white animate-ping" />
                  </button>
                )}

                <button 
                  onClick={() => {
                    setActiveTabSidebar("perfil");
                    setShowSidebar(true);
                  }}
                  className="w-10 h-10 rounded-full bg-white text-brand-charcoal hover:bg-neutral-100 border border-neutral-200 flex items-center justify-center pointer active:scale-95 transition-all cursor-pointer shadow-xs text-xs font-extrabold uppercase font-sans shrink-0"
                  title="Ver Painel do Usuário"
                >
                  {(() => {
                    const name = session.userType === "cliente" 
                      ? session.clienteData?.nomeCompleto 
                      : session.fornecedorData?.nomeGaragem;
                    return getInitials(name || "U");
                  })()}
                </button>
              </div>
            )}
          </div>

        </div>
      </header>

      <main className="max-w-7xl w-full mx-auto px-4 pt-8 pb-16 flex-grow space-y-8">
        
        {activeRoute === "hub" ? (
          <>
            {session.userType === "fornecedor" && emergencyRequests.length > 0 && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full bg-rose-50 border border-rose-200/50 p-4 rounded-3xl flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm text-xs"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-brand-red text-white flex items-center justify-center shrink-0 animate-pulse">
                    <AlertTriangle className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h4 className="font-extrabold text-[#4B4B4B] tracking-tight">Cuidado Proprietário! Casamentos precisam de carros de backup de emergência na área!</h4>
                    <p className="text-neutral-500 font-semibold mt-0.5">
                      Há <span className="font-black text-brand-red text-xs underline">{emergencyRequests.length} chamados de SOS ativos</span> em distritos vizinhos do seu endereço. Salve o dia!
                    </p>
                  </div>
                </div>
                <button 
                  onClick={() => setActiveRoute("sos_dashboard")}
                  className="bg-brand-red hover:bg-[#A93339] text-white font-black text-[10px] py-2.5 px-4 rounded-full border-none transition-all active:scale-95 cursor-pointer uppercase tracking-wider flex items-center gap-1.5"
                >
                  <span>Abrir Central SOS & Mapa</span>
                  <Map className="w-3.5 h-3.5" />
                </button>
              </motion.div>
            )}

            <section className="w-full">
              <div className="bg-white/80 p-6 sm:p-10 rounded-[38px] border border-[#C6A56B]/20 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-[0_15px_45px_rgba(198,165,107,0.03)] min-h-[220px]">
                
                <div className="absolute right-0 top-0 w-80 h-full bg-linear-to-bl from-brand-teal/[0.05] to-brand-gold/[0.02] rounded-l-full pointer-events-none" />

                <div className="space-y-3 max-w-xl z-20 flex-grow">
                  <span className="inline-flex items-center gap-1.5 bg-brand-teal/10 border border-brand-teal/20 text-brand-teal px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider">
                    <span className="w-1.5 h-1.5 bg-brand-teal rounded-full animate-pulse" />
                    {DYNAMIC_CAROUSEL_ADS[activeAdIndex].tag}
                  </span>
                  
                  <h1 className="text-xl sm:text-2.5xl font-serif font-black text-[#4B4B4B] leading-tight select-none">
                    {DYNAMIC_CAROUSEL_ADS[activeAdIndex].title}
                  </h1>

                  <p className="text-neutral-500 text-xs sm:text-sm font-semibold leading-relaxed font-sans">
                    {DYNAMIC_CAROUSEL_ADS[activeAdIndex].desc}
                  </p>

                  <div className="flex gap-2 pt-2 select-none">
                    {DYNAMIC_CAROUSEL_ADS.map((_, idx) => (
                      <button
                        key={idx}
                        onClick={() => setActiveAdIndex(idx)}
                        className={`w-2 h-2 rounded-full border-none cursor-pointer transition-all ${
                          activeAdIndex === idx ? "bg-brand-teal w-5" : "bg-neutral-200 hover:bg-neutral-300"
                        }`}
                        title={`Anúncio ${idx + 1}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 md:self-center shrink-0 z-20 w-full sm:w-auto">
                  {session.userType !== "fornecedor" && (
                    <button
                      onClick={() => {
                        if (session.userType === "cliente") {
                          setShowSOSModal(true);
                        } else {
                          setActionWarning({
                            type: "sos",
                            message: "Para disparar um alerta SOS de backup emergencial, você precisa estar logado com uma conta de Cliente. Crie uma conta ou faça login!"
                          });
                        }
                      }}
                      className="bg-brand-teal hover:bg-[#158C91] text-white font-extrabold p-4 px-6 rounded-2xl shadow-md cursor-pointer border-none uppercase text-xs tracking-wider flex items-center justify-center gap-1.5 active:scale-95 transition-all text-center"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Disparar Alerta SOS</span>
                    </button>
                  )}
                  
                  <button
                    onClick={() => setEmergencyOnly(!emergencyOnly)}
                    className={`p-4 px-6 rounded-2xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
                      emergencyOnly 
                        ? "bg-brand-teal/10 text-brand-teal border border-brand-teal/30 font-extrabold" 
                        : "bg-white text-neutral-600 border border-neutral-200/60 hover:bg-neutral-50"
                    }`}
                  >
                    <Clock className="w-4 h-4 text-brand-teal" />
                    <span>Ver Apenas Imediatos</span>
                  </button>
                </div>

              </div>
            </section>

            <section className="space-y-4">
              <div className="flex flex-col gap-4">
                
                <div className="bg-white p-4 rounded-[28px] border border-neutral-200/60 flex flex-col lg:flex-row justify-between lg:items-center gap-4 shadow-xs">
                  <div className="relative flex-grow lg:max-w-md">
                    <Search className="absolute left-4 top-3.5 w-4 h-4 text-[#C6A56B]" />
                    <input
                      type="text"
                      placeholder="Pesquisar garagens, modelos clássicos, ano..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full bg-[#F5F2EC]/40 hover:bg-[#F5F2EC]/70 focus:bg-white text-xs pl-11 pr-10 py-3.5 rounded-full border border-neutral-200 outline-none focus:border-brand-teal transition-all text-[#4B4B4B] font-semibold"
                    />
                    {searchQuery && (
                      <button
                        onClick={() => setSearchQuery("")}
                        className="absolute right-4 top-3.5 w-5 h-5 rounded-full bg-neutral-200 hover:bg-neutral-300 flex items-center justify-center border-none text-neutral-600 text-xs cursor-pointer"
                      >
                        ✕
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-2 bg-neutral-50 p-2 px-4 rounded-full border border-neutral-100/80">
                      <span className="text-[10px] font-black uppercase text-neutral-400">Garagem SOS</span>
                      <button
                        onClick={() => setEmergencyOnly(!emergencyOnly)}
                        className={`text-[10px] font-bold py-1 px-3.5 rounded-full uppercase border-none cursor-pointer transition-all ${
                          emergencyOnly ? "bg-brand-teal text-white shadow-sm" : "bg-neutral-200 text-neutral-500 hover:text-neutral-700"
                        }`}
                      >
                        {emergencyOnly ? "SÓ IMEDIATOS (SOS) Ativos" : "Todas Garagens"}
                      </button>
                    </div>

                    <button
                      onClick={resetFilters}
                      disabled={activeFiltersCount === 0}
                      className="text-xs font-bold text-neutral-400 hover:text-brand-red disabled:opacity-45 disabled:hover:text-neutral-400 transition-colors flex items-center gap-1 border-none cursor-pointer p-2 bg-transparent"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Limpar Busca</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pb-2">
                  <button
                    onClick={() => setSelectedCategories([])}
                    className={`py-3 px-5 rounded-full text-xs font-bold transition-all border-none cursor-pointer ${
                      selectedCategories.length === 0 
                        ? "bg-brand-charcoal text-white shadow-md" 
                        : "bg-white hover:bg-neutral-50 text-neutral-600 border border-neutral-200/50"
                    }`}
                  >
                    Todas Categorias
                  </button>

                  {CATEGORIES.map((cat) => {
                    const isSelected = selectedCategories.includes(cat.id);
                    return (
                      <button
                        key={cat.id}
                        onClick={() => {
                          setSelectedCategories(prev => {
                            if (prev.includes(cat.id)) {
                              return prev.filter(id => id !== cat.id);
                            } else {
                              return [...prev, cat.id];
                            }
                          });
                        }}
                        className={`py-3 px-5 rounded-full text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                          isSelected 
                            ? "bg-brand-charcoal text-white shadow-md border-none" 
                            : "bg-white hover:bg-[#F5F2EC]/60 text-neutral-600 border border-neutral-200/60"
                        }`}
                      >
                        {renderCategoryIcon(cat.iconName, "w-4.5 h-4.5")}
                        <span>{cat.name}</span>
                      </button>
                    );
                  })}
                </div>

                {activeFiltersCount > 0 && (
                  <div className="p-3.5 bg-white/70 border border-neutral-200/50 rounded-2xl flex items-center gap-2 flex-wrap text-xs">
                    <span className="font-extrabold text-neutral-400 uppercase tracking-tight text-[10px]">Ativos:</span>
                    
                    {selectedCategories.map(catId => {
                      const cat = CATEGORIES.find(c => c.id === catId);
                      return (
                        <span key={catId} className="bg-[#F5F2EC] border border-neutral-200 text-[#4B4B4B] px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1">
                          Categoria: {cat?.name}
                          <button 
                            onClick={() => setSelectedCategories(prev => prev.filter(id => id !== catId))}
                            className="bg-transparent border-none text-neutral-400 hover:text-black cursor-pointer ml-1 font-bold font-sans text-xs"
                          >
                            ✕
                          </button>
                        </span>
                      );
                    })}

                    {searchQuery && (
                      <span className="bg-[#F5F2EC] border border-neutral-200 text-[#4B4B4B] px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1">
                        Termo: "{searchQuery}"
                        <button 
                          onClick={() => setSearchQuery("")}
                          className="bg-transparent border-none text-neutral-400 hover:text-black cursor-pointer ml-1"
                        >
                          ✕
                        </button>
                      </span>
                    )}

                    {emergencyOnly && (
                      <span className="bg-brand-teal/5 border border-brand-teal/20 text-brand-teal px-3 py-1 rounded-full text-[11px] font-extrabold flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-brand-teal" />
                        <span>SÓ VEÍCULOS LIVRES DE AGENDAMENTO</span>
                        <button 
                          onClick={() => setEmergencyOnly(false)}
                          className="bg-transparent border-none text-brand-teal/70 hover:text-brand-teal cursor-pointer ml-1"
                        >
                          ✕
                        </button>
                      </span>
                    )}

                    <button 
                      onClick={resetFilters}
                      className="text-xs font-bold text-brand-red p-1 px-2.5 hover:bg-neutral-100 rounded-md bg-transparent border-none cursor-pointer"
                    >
                      Remover filtros
                    </button>
                  </div>
                )}

              </div>
            </section>

            <section className="space-y-6">
              <div className="flex justify-between items-center bg-[#F5F2EC] px-1">
                <h2 className="text-xs font-bold text-neutral-400 uppercase tracking-widest block font-mono">
                  {isLoading 
                    ? "Buscando relíquias homologadas..." 
                    : `Garagens Clássicas Disponíveis (${filteredSuppliers.length})`
                  }
                </h2>
              </div>

              {isLoading ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((idx) => (
                    <div key={idx} className="bg-white p-6 rounded-[32px] border border-neutral-100 h-72 animate-pulse space-y-4">
                      <div className="aspect-video bg-neutral-100 rounded-2xl w-full" />
                      <div className="h-4 bg-neutral-200 rounded w-1/3" />
                      <div className="h-3 bg-neutral-100 rounded w-2/3" />
                    </div>
                  ))}
                </div>
              ) : filteredSuppliers.length === 0 ? (
                <div className="p-12 text-center bg-white rounded-[32px] border border-neutral-200/50 max-w-md mx-auto space-y-4">
                  <Search className="w-8 h-8 text-neutral-400 mx-auto" />
                  <div>
                    <h3 className="font-extrabold text-[#4B4B4B] text-sm">Nenhuma Garage Encontrada</h3>
                    <p className="text-neutral-400 text-xs mt-1 font-semibold leading-relaxed">Não encontramos garagens de carros clássicos com estas configurações. Veja se não há erros na escrita ou remova os filtros ativos.</p>
                  </div>
                  <button 
                    onClick={resetFilters}
                    className="p-3 px-5 bg-brand-charcoal hover:bg-neutral-800 text-white font-extrabold text-xs rounded-full border-none cursor-pointer"
                  >
                    Resetar Filtros
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  <AnimatePresence mode="popLayout">
                    {visibleSuppliers.map((sup) => (
                      <SupplierCard
                        key={sup.id}
                        supplier={sup}
                        onClick={() => setActiveSupplierId(sup.id)}
                      />
                    ))}
                  </AnimatePresence>
                </div>
              )}

              {!isLoading && filteredSuppliers.length > visibleCount && (
                <div className="flex justify-center pt-4">
                  <button
                    onClick={() => setVisibleCount(prev => prev + 3)}
                    className="flex items-center gap-1.5 py-3.5 px-8 bg-white hover:bg-neutral-50 active:scale-95 transition-all text-[#4B4B4B] border border-neutral-200 rounded-full text-xs font-extrabold uppercase tracking-wider cursor-pointer shadow-sm"
                  >
                    <span>Mostrar Mais Garagens</span>
                    <span className="text-[10px] bg-neutral-100 text-neutral-500 px-2 py-0.5 rounded-full font-bold">
                      +{filteredSuppliers.length - visibleCount}
                    </span>
                  </button>
                </div>
              )}

            </section>

            <section className="pt-8">
              <div className="p-8 bg-white rounded-[36px] border border-neutral-200/50 grid grid-cols-1 md:grid-cols-3 gap-8">
                <div className="space-y-2 text-xs">
                  <div className="w-10 h-10 rounded-full bg-brand-teal/10 text-brand-teal flex items-center justify-center shrink-0">
                    <Shield className="w-5 h-5 text-brand-teal" />
                  </div>
                  <h4 className="font-serif font-extrabold text-[#4B4B4B] text-base leading-none pt-2">Segurança Cerimonial</h4>
                  <p className="text-neutral-500 leading-relaxed font-semibold">
                    Todos os automóveis em exibição possuem motores sob vistorias mecânicas rígidas de restauração, pneus novos e motoristas trajados a gala.
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="w-10 h-10 rounded-full bg-brand-teal/10 text-brand-teal flex items-center justify-center shrink-0">
                    <CreditCard className="w-5 h-5 text-brand-teal" />
                  </div>
                  <h4 className="font-serif font-extrabold text-[#4B4B4B] text-base leading-none pt-2">Livre de Comissões</h4>
                  <p className="text-neutral-500 leading-relaxed font-semibold">
                    Evite faturamentos inflados de assessorias corporativas. Pague o preço base limpo diretamente ao proprietário do veículo antigo.
                  </p>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="w-10 h-10 rounded-full bg-brand-teal/10 text-brand-teal flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-brand-teal" />
                  </div>
                  <h4 className="font-serif font-extrabold text-[#4B4B4B] text-base leading-none pt-2">Calendários Sincronizados</h4>
                  <p className="text-neutral-500 leading-relaxed font-semibold">
                    Consulte os dias indisponíveis no calendário de cada veículo antes de mandar mensagem no WhatsApp para fechar. Transparência pré-agendada.
                  </p>
                </div>
              </div>
            </section>
          </>
        ) : (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="space-y-8"
          >
            {activeRoute === "perfil" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#C6A56B]/20 pb-4">
                  <button 
                    onClick={() => setActiveRoute("hub")}
                    className="flex items-center gap-1.5 text-xs font-bold text-neutral-400 hover:text-brand-charcoal transition-colors border-none bg-transparent cursor-pointer"
                  >
                    ← Voltar para o Catálogo Geral
                  </button>
                  <span className="text-[10px] font-bold text-brand-teal bg-brand-teal/5 px-2.5 py-1 rounded-md uppercase">
                    Painel do Usuário: {session.userType === "cliente" ? "Contratante" : "Proprietário"}
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-xs font-semibold">
                  <div className="lg:col-span-4 space-y-6">
                    <div className="p-6 bg-white rounded-[32px] border border-neutral-200/50 text-center space-y-4">
                      <div className="w-20 h-20 bg-brand-cream border border-[#C6A56B]/30 rounded-full flex items-center justify-center mx-auto shadow-inner text-lg font-black text-brand-charcoal uppercase font-sans">
                        {(() => {
                          const name = session.userType === "cliente" 
                            ? session.clienteData?.nomeCompleto 
                            : session.fornecedorData?.nomeGaragem;
                          return getInitials(name || "U");
                        })()}
                      </div>
                      <div>
                        <h3 className="font-serif font-extrabold text-base text-[#4B4B4B]">
                          {session.userType === "cliente" ? session.clienteData?.nomeCompleto : session.fornecedorData?.nomeGaragem}
                        </h3>
                        <p className="text-[9px] bg-brand-charcoal text-[#F5F2EC] px-3 py-1 rounded-full uppercase font-bold tracking-widest inline-block mt-2">
                          Usuário: {session.userType === "cliente" ? "Cliente" : "Dono de Garagem"}
                        </p>
                      </div>

                      <div className="pt-4 border-t border-neutral-100 text-left text-neutral-500 space-y-2">
                        <p><b>E-mail:</b> {session.userType === "cliente" ? session.clienteData?.email : session.fornecedorData?.email}</p>
                        <p><b>Telefone / WhatsApp:</b> {session.userType === "cliente" ? session.clienteData?.telefone : session.fornecedorData?.telefone}</p>
                        <p><b>Local de Cobertura:</b> {session.userType === "cliente" ? session.clienteData?.endereco : session.fornecedorData?.endereco}</p>
                        {session.userType === "fornecedor" && (
                          <p><b>Proprietário Responsável:</b> {session.fornecedorData?.nomeProprietario}</p>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="lg:col-span-8 bg-white p-6 sm:p-8 rounded-[32px] border border-neutral-200/60 text-brand-charcoal space-y-6">
                    <div>
                      <h3 className="font-serif font-black text-lg text-[#4B4B4B]">Ficha Cadastral no Vintago</h3>
                      <p className="text-neutral-400 text-xs font-semibold">Confirme abaixo as informações sincronizadas do seu perfil comercial.</p>
                    </div>

                    <form 
                      onSubmit={(e) => {
                        e.preventDefault();
                        setActiveRoute("hub");
                      }}
                      className="space-y-4"
                    >
                      {session.userType === "cliente" ? (
                        <>
                          <div className="space-y-1">
                            <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome Completo do Cliente</label>
                            <input 
                              type="text" 
                              required
                              value={cliNome || session.clienteData?.nomeCompleto || ""}
                              onChange={(e) => {
                                setCliNome(e.target.value);
                                if(session.clienteData) session.clienteData.nomeCompleto = e.target.value;
                              }}
                              className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">E-mail Comercial</label>
                              <input 
                                type="email" 
                                required
                                readOnly
                                value={session.clienteData?.email || ""}
                                className="w-full p-3 bg-neutral-100 border border-neutral-200 rounded-xl text-neutral-400 focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">WhatsApp de Contato</label>
                              <input 
                                type="text" 
                                required
                                value={cliTelefone || session.clienteData?.telefone || ""}
                                onChange={(e) => {
                                  setCliTelefone(e.target.value);
                                  if(session.clienteData) session.clienteData.telefone = e.target.value;
                                }}
                                className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-bold text-neutral-400 uppercase text-[9px] block">Endereço / Localização do Evento ou Coordenadas GPS</label>
                            <input 
                              type="text" 
                              required
                              placeholder="Ex: América, Joinville - SC ou -26.2891, -48.8492"
                              value={cliLocalizacao || session.clienteData?.endereco || ""}
                              onChange={(e) => {
                                setCliLocalizacao(e.target.value);
                                if(session.clienteData) session.clienteData.endereco = e.target.value;
                              }}
                              className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl text-neutral-850 font-bold"
                            />
                            <p className="text-[9px] text-[#C6A56B] italic font-medium leading-normal mt-1">
                              💡 <b>Localização Precisa</b>: Cole as coordenadas GPS exatas do Google Maps (Ex: <code>-26.2891, -48.8492</code>) para posicionar o marcador.
                            </p>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome Fantasia da Garagem Antiga</label>
                              <input 
                                type="text" 
                                required
                                value={supNomeGaragem || session.fornecedorData?.nomeGaragem || ""}
                                onChange={(e) => {
                                  setSupNomeGaragem(e.target.value);
                                  if(session.fornecedorData) session.fornecedorData.nomeGaragem = e.target.value;
                                }}
                                className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome do Proprietário / Responsável</label>
                              <input 
                                type="text" 
                                required
                                value={supNomeProprietario || session.fornecedorData?.nomeProprietario || ""}
                                onChange={(e) => {
                                  setSupNomeProprietario(e.target.value);
                                  if(session.fornecedorData) session.fornecedorData.nomeProprietario = e.target.value;
                                }}
                                className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl"
                              />
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">E-mail de Cadastro</label>
                              <input 
                                type="email" 
                                required
                                readOnly
                                value={session.fornecedorData?.email || ""}
                                className="w-full p-3 bg-neutral-100 border border-neutral-200 rounded-xl text-neutral-400 focus:outline-none"
                              />
                            </div>
                            <div className="space-y-1">
                              <label className="font-bold text-neutral-400 uppercase text-[9px] block">WhatsApp para Noivos Mandarem Mensagem</label>
                              <input 
                                type="text" 
                                required
                                value={supTelefone || session.fornecedorData?.telefone || ""}
                                onChange={(e) => {
                                  setSupTelefone(e.target.value);
                                  if(session.fornecedorData) session.fornecedorData.telefone = e.target.value;
                                }}
                                className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label className="font-bold text-neutral-400 uppercase text-[9px] block">Endereço Sede da Garagem ou GPS</label>
                            <input 
                              type="text" 
                              required
                              placeholder="Ex: América, Joinville - SC ou -26.3015, -48.8434"
                              value={supLocalizacao || session.fornecedorData?.endereco || ""}
                              onChange={(e) => {
                                setSupLocalizacao(e.target.value);
                                if(session.fornecedorData) {
                                  session.fornecedorData.endereco = e.target.value;
                                  const keyId = `sup-${session.fornecedorData.email.replace(/[^a-zA-Z0-9]/g, "-")}`;
                                  const matchingSup = suppliers.find(s => s.id === keyId);
                                  if(matchingSup) {
                                    matchingSup.location = e.target.value;
                                  }
                                }
                              }}
                              className="w-full p-3 bg-[#F5F2EC]/50 border border-neutral-200 rounded-xl font-bold text-xs"
                            />
                            <p className="text-[9px] text-[#C6A56B] italic font-medium leading-normal mt-1">
                              💡 <b>Localização Precisa</b>: Cole as coordenadas GPS exatas do Google Maps (Ex: <code>-26.3015, -48.8434</code>) para sua garagem aparecer perfeitamente no mapa.
                            </p>
                          </div>
                        </>
                      )}

                      <button 
                        type="submit"
                        className="w-full py-4 bg-brand-teal hover:bg-[#158C91] text-white font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none"
                      >
                        Salvar Informações cadastrais
                      </button>

                    </form>

                  </div>
                </div>

              </div>
            )}

            {activeRoute === "produtos" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#C6A56B]/20 pb-4">
                  <button 
                    onClick={() => setActiveRoute("hub")}
                    className="flex items-center gap-1.5 text-xs font-bold text-neutral-400 hover:text-brand-charcoal transition-colors border-none bg-transparent cursor-pointer"
                  >
                    ← Voltar para o Catálogo Geral
                  </button>
                  <span className="text-[10px] font-bold text-brand-teal bg-brand-teal/5 px-2.5 py-1 rounded-md uppercase font-mono">
                    Garagem: Administrador de Frota
                  </span>
                </div>

                {editedSuccess && (
                  <div className="p-4 bg-emerald-50 border border-emerald-250 rounded-2xl text-emerald-800 text-xs font-bold">
                     ✓ Catálogo atualizado com sucesso! Veículo clássico publicado imediatamente para consulta na vitrine principal.
                  </div>
                )}

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-xs font-semibold">
                  
                  <form 
                    onSubmit={handleVehicleAddSubmit}
                    className="lg:col-span-5 bg-white p-6 rounded-[32px] border border-neutral-200/50 space-y-4"
                  >
                    <div>
                      <h3 className="font-serif font-black text-lg text-brand-charcoal">
                        {editingVehicleIndex !== null ? "Editar Veículo Antigo" : "Cadastrar Carro Vintage"}
                      </h3>
                      <p className="text-neutral-400 text-xs font-medium mt-0.5">Cadastre modelos, ano, fotos e consulte reservas.</p>
                    </div>

                    {vehicleError && (
                      <p className="text-rose-600 bg-rose-50 p-2.5 rounded-lg border border-rose-100">{vehicleError}</p>
                    )}

                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome do Veículo Clássico</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: Chevrolet Bel Air V8"
                        value={vehName}
                        onChange={(e) => setVehName(e.target.value)}
                        className="w-full p-3 bg-[#F5F2EC]/40 border border-neutral-250 rounded-xl"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="font-bold text-neutral-400 uppercase text-[9px] block">Ano de Fabricação</label>
                        <input 
                          type="number" 
                          required
                          min={1900}
                          max={2026}
                          value={vehYear}
                          onChange={(e) => setVehYear(Number(e.target.value))}
                          className="w-full p-3 bg-[#F5F2EC]/40 border border-neutral-250 rounded-xl"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-bold text-neutral-400 uppercase text-[9px] block">Preço Base de Aluguel</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Ex: R$ 1.800"
                          value={vehPrice}
                          onChange={(e) => setVehPrice(e.target.value)}
                          className="w-full p-3 bg-[#F5F2EC]/40 border border-neutral-250 rounded-xl"
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Categoria de Enquadramento</label>
                      <select 
                        value={vehCategory}
                        onChange={(e) => setVehCategory(e.target.value)}
                        className="w-full p-3 bg-[#F5F2EC]/40 border border-[#C6A56B]/20 rounded-xl text-neutral-700 font-bold"
                      >
                        {CATEGORIES.map(c => (
                          <option key={c.id} value={c.id}>{c.name}</option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-3">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block flex justify-between">
                        <span>Carregar Fotos Oficiais (Mínimo 3 Imagens)</span>
                        <span className="text-brand-teal font-extrabold normal-case">Salva no Supabase Bucket</span>
                      </label>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {[
                          { title: "Exterior Frontal", label: "Frente do carro" },
                          { title: "Caixa Lateral", label: "Perfil/Lateral" },
                          { title: "Cabine Interna", label: "Cockpit/Interior" }
                        ].map((slot, index) => {
                          const value = vehPhotos[index];
                          const isUploading = uploading[index];
                          const progress = uploadProgress[index];
                          
                          return (
                            <div 
                              key={index}
                              className="relative min-h-[140px] rounded-2xl border-2 border-dashed border-neutral-200 bg-neutral-50 flex flex-col items-center justify-center p-4 text-center hover:border-brand-teal/40 transition-colors group overflow-hidden"
                            >
                              {value ? (
                                <div className="absolute inset-0 w-full h-full flex flex-col justify-between">
                                  <img 
                                    src={value} 
                                    alt={slot.title} 
                                    className="w-full h-full object-cover" 
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col items-center justify-center p-2 text-white">
                                    <span className="text-[10px] font-bold uppercase tracking-wider mb-2">Enviar Outra Foto</span>
                                    <button
                                      type="button"
                                      onClick={() => handleRemovePhotoSlot(index)}
                                      className="p-1 px-2.5 bg-brand-red hover:bg-red-700 text-white text-[9px] font-bold rounded-lg uppercase tracking-wider border-none cursor-pointer flex items-center gap-1 shadow-lg"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      <span>Remover</span>
                                    </button>
                                  </div>
                                  <div className="absolute bottom-1.5 left-1.5 right-1.5 bg-black/55 backdrop-blur-xs px-2 py-1 rounded-md text-[8px] text-emerald-400 font-bold tracking-tight text-center">
                                    Supabase Bucket ✓
                                  </div>
                                </div>
                              ) : isUploading ? (
                                <div className="space-y-2 w-full px-2">
                                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-brand-teal border-t-transparent mx-auto"></div>
                                  <p className="text-[9px] text-neutral-500 font-bold uppercase block">Enviando...</p>
                                  <div className="w-full h-1.5 bg-neutral-200 rounded-full overflow-hidden">
                                    <div 
                                      className="h-full bg-brand-teal transition-all duration-150" 
                                      style={{ width: `${progress}%` }}
                                    />
                                  </div>
                                  <span className="text-[8px] text-neutral-400 font-mono block">{progress}%</span>
                                </div>
                              ) : (
                                <label className="w-full h-full flex flex-col items-center justify-center cursor-pointer select-none">
                                  <UploadCloud className="w-6 h-6 text-neutral-400 group-hover:text-brand-teal transition-colors mb-1" />
                                  <span className="text-[10px] font-extrabold text-brand-charcoal leading-none block">{slot.title}</span>
                                  <span className="text-[8px] text-neutral-400 font-medium mt-1 leading-tight">{slot.label}</span>
                                  <input 
                                    type="file"
                                    accept="image/*"
                                    required={!value}
                                    onChange={(e) => {
                                      const file = e.target.files?.[0] || null;
                                      handlePhotoUploadSlot(index, file);
                                    }}
                                    className="hidden"
                                  />
                                </label>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="p-3 bg-brand-[#F5F2EC]/20 rounded-xl border border-neutral-200 flex items-center justify-between">
                      <div>
                        <p className="font-extrabold text-[11px] text-brand-charcoal">Está Pronto para Despacho Imediato?</p>
                        <p className="text-[10px] text-neutral-400 font-medium">Marcada como livre e disponível para SOS rápidos</p>
                      </div>
                      <input 
                        type="checkbox" 
                        checked={vehImmediate} 
                        onChange={(e) => setVehImmediate(e.target.checked)}
                        className="w-4 h-4 accent-brand-teal cursor-pointer"
                      />
                    </div>

                    <div className="p-4 bg-brand-cream/45 border border-[#C6A56B]/25 rounded-2xl space-y-2.5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div>
                          <label className="font-bold text-neutral-400 uppercase text-[9px] block">Bloquear Datas de locação</label>
                          <p className="text-[10px] text-neutral-450 font-medium leading-tight">Clique nos dias abaixo para marcar como ALUGADO.</p>
                        </div>
                        
                        <div className="flex items-center gap-1 self-start sm:self-auto select-none">
                          <button
                            type="button"
                            onClick={() => setCurrentMonthOwner(prev => prev > 0 ? prev - 1 : 11)}
                            className="w-5 h-5 rounded border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center cursor-pointer text-xs"
                            title="Mês Anterior"
                          >
                            ‹
                          </button>
                          
                          <select
                            value={currentMonthOwner}
                            onChange={(e) => setCurrentMonthOwner(Number(e.target.value))}
                            className="p-0.5 border border-neutral-200 bg-white rounded text-[10px] font-extrabold text-[#4B4B4B] outline-none cursor-pointer"
                          >
                            {ownerMonthNames.map((m, idx) => (
                              <option key={idx} value={idx}>{m}</option>
                            ))}
                          </select>

                          <button
                            type="button"
                            onClick={() => setCurrentMonthOwner(prev => prev < 11 ? prev + 1 : 0)}
                            className="w-5 h-5 rounded border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center cursor-pointer text-xs"
                            title="Próximo Mês"
                          >
                            ›
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-[10px] text-center font-bold font-sans">
                        {["Se", "Te", "Qu", "Qu", "Se", "Sá", "Do"].map((d, i) => (
                          <span key={i} className="text-neutral-400 py-0.5 font-bold uppercase text-[9px]">{d}</span>
                        ))}

                        {Array.from({ length: getOwnerStartDayOffset() }).map((_, i) => (
                          <div key={`offset-${i}`} className="w-full aspect-square" />
                        ))}

                        {Array.from({ length: getDaysInOwnerMonth() }, (_, i) => i + 1).map((day) => {
                          const monthStr = (currentMonthOwner + 1).toString().padStart(2, "0");
                          const formattedCurrent = `2026-${monthStr}-${day.toString().padStart(2, "0")}`;
                          const isBooked = vehReservedDates.includes(formattedCurrent);

                          return (
                            <button
                              key={day}
                              type="button"
                              onClick={() => handleToggleBookingDate(day)}
                              className={`p-1 rounded-lg border-none cursor-pointer flex items-center justify-center font-bold aspect-square ${
                                isBooked 
                                  ? "bg-brand-red text-white hover:bg-brand-red/80 shadow-xs" 
                                  : "bg-white border border-neutral-200 hover:bg-neutral-100 text-[#4B4B4B]"
                              }`}
                              title={isBooked ? "Dia locado/Alugado" : "Dia livre para agendar"}
                            >
                              {day}
                            </button>
                          );
                        })}
                      </div>

                      <div className="text-[10px] font-bold text-neutral-400 font-sans text-right pt-1">
                        Total de dias ocupados (no ano): <span className="text-zinc-800 bg-white border px-2 py-0.5 rounded-md">{vehReservedDates.length} dias</span>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button 
                        type="submit"
                        className="flex-grow py-3.5 bg-brand-charcoal text-[#F5F2EC] hover:bg-neutral-800 font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none shadow-xs text-center"
                      >
                        {editingVehicleIndex !== null ? "Atualizar Dados" : "Publicar Veículo"}
                      </button>
                      
                      {editingVehicleIndex !== null && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingVehicleIndex(null);
                            setVehName("");
                            setVehPrice("");
                            setVehCategory("classicos");
                            setVehYear(1968);
                            setVehReservedDates([]);
                          }}
                          className="py-3.5 px-4 bg-neutral-200 hover:bg-neutral-300 text-neutral-700 font-extrabold rounded-full cursor-pointer border-none"
                        >
                          Cancelar
                        </button>
                      )}
                    </div>

                  </form>

                  <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-[32px] border border-neutral-200/50 flex flex-col justify-between">
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-serif font-black text-lg text-brand-charcoal">Frota de Veículos da Garagem</h3>
                        <p className="text-neutral-400 text-xs font-semibold leading-relaxed">
                          Estes são os carros vintage publicados na sua conta comercial para acesso de todos os noivos e cerimônias.
                        </p>
                      </div>

                      <div className="divide-y divide-neutral-100 max-h-[500px] overflow-y-auto pr-1">
                        {(() => {
                          const myEmail = session.fornecedorData?.email;
                          const garageId = `sup-${myEmail?.replace(/[^a-zA-Z0-9]/g, "-")}`;
                          const myGarage = suppliers.find(s => s.id === garageId);
                          const catalog = myGarage?.catalogItems || [];

                          if (catalog.length === 0) {
                            return (
                              <div className="text-center py-16 text-neutral-400 font-semibold italic space-y-3 font-sans">
                                <Package className="w-10 h-10 text-neutral-300 mx-auto" />
                                <p>Nenhum veículo antigo cadastrado na sua garagem.</p>
                                <p className="text-[10px] text-neutral-450 font-normal not-italic">Utilize a ficha de cadastro ao lado para inserir o primeiro carro!</p>
                              </div>
                            );
                          }

                          return catalog.map((car, idx) => {
                            return (
                              <div key={idx} className="py-4 flex items-center justify-between gap-4 first:pt-0 last:pb-0 font-sans">
                                <div className="flex items-center gap-3">
                                  <img 
                                    src={car.photos[0] || "https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80"} 
                                    alt="" 
                                    className="w-12 h-12 object-cover rounded-xl border shrink-0" 
                                  />
                                  <div>
                                    <h4 className="font-extrabold text-[#4B4B4B] text-xs uppercase">{car.name} <span className="text-brand-gold">({car.year})</span></h4>
                                    <p className="text-[10px] text-neutral-400 font-bold mt-0.5 uppercase tracking-wide">
                                      Preço: <span className="text-brand-teal font-extrabold">{car.price}</span> • Categoria: {CATEGORIES.find(c => c.id === car.category)?.name || car.category}
                                    </p>
                                    <div className="flex gap-2.5 mt-1 items-center">
                                      <span className={`inline-block text-[9px] font-black px-2 py-0.2 rounded-sm uppercase ${
                                        car.immediateAvailable ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"
                                      }`}>
                                        {car.immediateAvailable ? "SOS Pronta Entrega" : "Agendado / Normal"}
                                      </span>
                                      <span className="text-[10px] text-neutral-400 font-semibold font-mono">Bookings: {car.reservedDates?.length || 0} dias ocupados</span>
                                    </div>
                                  </div>
                                </div>

                                <div className="flex gap-2 shrink-0 select-none">
                                  <button
                                    onClick={() => handleEditVehiclePreset(idx, car)}
                                    className="p-1 px-3 bg-neutral-100 hover:bg-neutral-200 border-none rounded-lg text-[10px] font-extrabold cursor-pointer transition-colors"
                                  >
                                    Editar
                                  </button>
                                  <button
                                    onClick={() => handleDeleteVehiclePreset(idx)}
                                    className="w-8 h-8 rounded-full hover:bg-rose-50 text-neutral-400 hover:text-brand-red flex items-center justify-center border-none cursor-pointer text-sm"
                                  >
                                    ✕
                                  </button>
                                </div>
                              </div>
                            );
                          });

                        })()}
                      </div>
                    </div>

                    <div className="pt-4 border-t border-neutral-100/80 flex items-center justify-between text-neutral-400 text-xs font-semibold leading-none">
                      <span>Total de veículos anunciados:</span>
                      <span className="font-black text-brand-charcoal font-sans bg-brand-cream/60 p-1 px-3 rounded-md">
                        {(() => {
                          const myEmail = session.fornecedorData?.email;
                          const garageId = `sup-${myEmail?.replace(/[^a-zA-Z0-9]/g, "-")}`;
                          const myGarage = suppliers.find(s => s.id === garageId);
                          return myGarage?.catalogItems?.length || 0;
                        })()}
                      </span>
                    </div>

                  </div>

                </div>

              </div>
            )}

            {activeRoute === "sos_dashboard" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#C6A56B]/20 pb-4">
                  <button 
                    onClick={() => setActiveRoute("hub")}
                    className="flex items-center gap-1.5 text-xs font-bold text-neutral-400 hover:text-brand-charcoal transition-colors border-none bg-transparent cursor-pointer"
                  >
                    ← Voltar para o Catálogo Geral
                  </button>
                  <span className="text-[10px] font-bold text-brand-red bg-rose-50 px-2.5 py-1 rounded-md uppercase flex items-center gap-1.5 font-sans animate-pulse">
                    <span className="w-1.5 h-1.5 bg-brand-red rounded-full" />
                    Central de Ruptura Ativa
                  </span>
                </div>

                <div className="text-center space-y-2 max-w-2xl mx-auto py-2 flex flex-col items-center">
                  <h2 className="text-2xl sm:text-2.5xl font-serif font-black text-[#4B4B4B]">Central de Despacho de Backup SOS</h2>
                  <p className="text-neutral-500 text-xs sm:text-sm font-semibold max-w-lg">
                    Monitore chamados de desabastecimento em tempo real em sua região (Joinville, Araquari ou Florianópolis). Ofereça frotas reservas para casamentos necessitados!
                  </p>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 text-xs font-semibold leading-normal">
                  
                  <div className="lg:col-span-7 bg-white p-6 rounded-[32px] border border-neutral-200/50 space-y-4">
                    <div>
                      <h3 className="font-serif font-bold text-base text-brand-charcoal">GPS: Mapa de Cobertura</h3>
                      <p className="text-neutral-400 mt-1">Sua garagem em <span className="text-[#C6A56B] font-bold">{session.fornecedorData?.endereco || "Joinville - SC"}</span> visualizará os alarmes próximos.</p>
                    </div>

                    <EmergencyMap
                      registeredArea={session.fornecedorData?.endereco || "Joinville - SC"}
                      emergencyRequests={visibleEmergencyRequests}
                      selectedRequestId={selectedEmergencyRequestId}
                      onSelectRequest={(id) => setSelectedEmergencyRequestId(id)}
                    />
                  </div>

                  <div className="lg:col-span-5 bg-white p-6 rounded-[32px] border border-neutral-200/50 flex flex-col justify-between h-[510px]">
                    <div className="space-y-4 flex-grow flex flex-col overflow-hidden">
                      <div className="flex justify-between items-center pb-2 border-b">
                        <h3 className="font-serif font-bold text-sm text-brand-charcoal">Fila de Alarmes SOS Ativos</h3>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSupplierSOSModal(true);
                          }}
                          className="bg-[#C6A56B]/15 text-[#C6A56B] hover:bg-[#C6A56B]/25 p-1 px-2 rounded font-black text-[9px] uppercase tracking-wider border-none cursor-pointer"
                        >
                          Simular Alerta
                        </button>
                      </div>

                      <div className="space-y-3 overflow-y-auto pr-1 flex-grow">
                        {visibleEmergencyRequests.length === 0 ? (
                          <div className="text-center py-20 text-neutral-400 italic space-y-3 font-sans">
                            <CheckCircle2 className="w-10 h-10 text-[#1CA4A9]/40 mx-auto" />
                            <p className="font-bold text-neutral-400 text-[10px] uppercase tracking-wider">Nenhuma emergência relatada na rede!</p>
                            <p className="text-[9px] not-italic text-neutral-400 font-normal">Tudo fluindo perfeitamente.</p>
                          </div>
                        ) : (
                          visibleEmergencyRequests.map((req) => {
                            const isSelected = selectedEmergencyRequestId === req.id;
                            return (
                              <div
                                key={req.id}
                                onClick={() => setSelectedEmergencyRequestId(req.id)}
                                className={`p-4 rounded-2xl border transition-all cursor-pointer text-left ${
                                  isSelected 
                                    ? "bg-[#F5F2EC]/60 border-brand-red ring-2 ring-brand-red/10 shadow-xs" 
                                    : "bg-neutral-50 hover:bg-[#F5F2EC]/30 border-neutral-200/55"
                                }`}
                              >
                                <div className="flex justify-between items-center">
                                  <span className="text-[9px] font-black uppercase text-brand-teal bg-brand-teal/10 px-2 py-0.5 rounded-sm">
                                    {req.categoryName}
                                  </span>
                                  <span className="text-[10px] text-neutral-400 font-semibold">{req.timestamp || "Agora mesmo"}</span>
                                </div>

                                <h4 className="font-serif font-extrabold text-neutral-900 text-xs mt-2.5 block">{req.companyName}</h4>
                                <p className="text-neutral-500 font-medium italic mt-1 line-clamp-2">"{req.itemDescription}"</p>
                                
                                <div className="pt-2 border-t mt-3 flex items-center justify-between">
                                  <p className="text-[10px] text-neutral-400 font-bold flex items-center gap-1 leading-none">
                                    <MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" />
                                    <span className="truncate max-w-[130px]">{req.address}</span>
                                  </p>

                                  <div className="flex items-center gap-2">
                                    {session.userType === "cliente" && session.clienteData?.email && req.creatorEmail === session.clienteData.email && (
                                      <button
                                        type="button"
                                        onClick={async (e) => {
                                          e.stopPropagation();
                                          if (window.confirm("Deseja marcar essa emergência como Resolvida e removê-la do mapa?")) {
                                            const updated = await dbRepo.deleteEmergencyRequest(req.id);
                                            setEmergencyRequests(updated);
                                            alert("Seu chamado SOS foi removido e marcado como resolvido com sucesso!");
                                            // Atualiza no mapa ou em outros componentes por transmissão de evento
                                            window.dispatchEvent(new Event("vintago_sos_updated"));
                                          }
                                        }}
                                        className="py-1.5 px-3 bg-[#E11D48] hover:bg-[#BE123C] text-white rounded-lg text-[10px] uppercase font-black tracking-wider cursor-pointer border-none flex items-center gap-1 transition-all"
                                      >
                                        <Trash2 className="w-3 h-3 text-white" />
                                        <span>Excluir</span>
                                      </button>
                                    )}

                                    {session.userType === "fornecedor" && (
                                      <a
                                        href={`https://wa.me/${(session.fornecedorData?.telefone || "11987650102").replace(/\D/g, "")}?text=Olá,%20vi%20seu%20chamado%20de%20socorro%20SOS%20antigo%20para%20o%20carro%20clássico%20${encodeURIComponent(req.categoryName)}.%20Estou%20com%20um%20veículo%20de%20backup%20pronto%20na%20garagem!`}
                                        onClick={(e) => e.stopPropagation()}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="py-1.5 px-3 bg-brand-teal hover:bg-[#158C91] text-white rounded-lg text-[10px] uppercase font-black tracking-wider no-underline block"
                                      >
                                        Atender
                                      </a>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  </div>

                </div>

              </div>
            )}

            {activeRoute === "meus_alugueis" && (
              <div className="space-y-6">
                <div className="flex items-center justify-between border-b border-[#C6A56B]/20 pb-4">
                  <button 
                    onClick={() => setActiveRoute("hub")}
                    className="flex items-center gap-1.5 text-xs font-bold text-neutral-400 hover:text-brand-charcoal transition-colors border-none bg-transparent cursor-pointer"
                  >
                    ← Voltar para o Catálogo Geral
                  </button>
                  <span className="text-[10px] font-bold text-brand-teal bg-brand-teal/5 px-2.5 py-1 rounded-md uppercase">
                    {session.userType === "cliente" ? "Painel do Cliente: Meus Aluguéis" : "Painel da Garagem: Reservas Recebidas"}
                  </span>
                </div>

                <div className="space-y-4">
                  <h3 className="font-serif font-black text-lg text-brand-charcoal">
                    {session.userType === "cliente" ? "Histórico de Reservas de Veículos" : "Reservas Recebidas do Hub"}
                  </h3>
                  <p className="text-neutral-400 text-xs font-semibold leading-relaxed">
                    {session.userType === "cliente" 
                      ? "Confira os veículos clássicos alugados para seu evento. Em caso de dúvidas, converse diretamente com o colecionador responsável."
                      : "Gerencie e acompanhe as datas contratadas por noivos para suas cerimônias."}
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-6 font-sans text-xs">
                  {(() => {
                    const myEmail = session.userType === "cliente" 
                      ? session.clienteData?.email 
                      : session.fornecedorData?.email;

                    const filteredRes = session.userType === "cliente"
                      ? reservations.filter(r => r.client_email?.toLowerCase() === myEmail?.toLowerCase())
                      : reservations.filter(r => {
                          const supId = `sup-${myEmail?.replace(/[^a-zA-Z0-9]/g, "-")}`;
                          return r.supplier_id === supId;
                        });

                    const activeReservations = filteredRes.filter(r => r.status !== "cancelado");

                    if (activeReservations.length === 0) {
                      return (
                        <div className="text-center py-16 bg-white rounded-[32px] border border-neutral-200/50 max-w-md mx-auto space-y-4">
                          <Package className="w-10 h-10 text-neutral-350 mx-auto" />
                          <h4 className="font-extrabold text-[#4B4B4B]">Nenhuma Reserva Ativa</h4>
                          <p className="text-neutral-450 font-normal">
                            {session.userType === "cliente" 
                              ? "Você ainda não alugou nenhum carro clássico para seu casamento."
                              : "Sua frota ainda não recebeu reservas pagas no Hub."}
                          </p>
                          {session.userType === "cliente" && (
                            <button
                              type="button"
                              onClick={() => setActiveRoute("hub")}
                              className="p-3 px-5 bg-brand-charcoal hover:bg-neutral-800 text-white font-extrabold rounded-full border-none cursor-pointer"
                            >
                              Explorar Veículos
                            </button>
                          )}
                        </div>
                      );
                    }

                    return activeReservations.map((res) => {
                      const supplierObj = suppliers.find(s => s.id === res.supplier_id);
                      const vehicle = supplierObj?.catalogItems.find(c => c.id === res.item_id) || {
                        name: "Veículo Vintage",
                        photos: ["https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80"],
                        year: "N/A",
                        price: `R$ ${res.base_price}`
                      };

                      return (
                        <div key={res.id} className="bg-white rounded-3xl border border-neutral-200/50 p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                          <div className="md:col-span-3">
                            <img 
                              src={vehicle.photos?.[0] || "https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80"} 
                              alt={vehicle.name} 
                              className="w-full aspect-[4/3] object-cover rounded-2xl border" 
                            />
                          </div>

                          <div className="md:col-span-5 space-y-2">
                            <div>
                              <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[8px] font-black uppercase px-2 py-0.5 rounded">
                                Pago & Confirmado ✓
                              </span>
                              <h4 className="font-serif font-black text-[#4B4B4B] text-base mt-1.5 uppercase leading-none">
                                {vehicle.name} <span className="text-brand-gold">({vehicle.year})</span>
                              </h4>
                              <p className="text-[10px] text-neutral-400 font-bold uppercase mt-0.5">
                                {session.userType === "cliente" ? `Garagem: ${supplierObj?.name || "Colecionador"}` : `Contratante: ${res.client_email}`}
                              </p>
                            </div>

                            <div className="flex gap-2 flex-wrap items-center">
                              <span className="text-[9px] font-bold text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded uppercase">
                                Código: VTG-{res.id.slice(-6).toUpperCase()}
                              </span>
                              <span className="text-[9px] font-black text-brand-teal bg-brand-teal/5 px-2 py-0.5 rounded uppercase font-mono">
                                {res.reserved_dates?.length || 1} dia(s)
                              </span>
                            </div>

                            <p className="text-neutral-500 font-medium">
                              <b>Datas Reservadas:</b> {res.reserved_dates?.map((d: string) => d.split("-")[2]).join(", ")} de {monthNames[Number(res.reserved_dates?.[0]?.split("-")[1]) - 1] || "Junho"} de 2026
                            </p>
                          </div>

                          <div className="md:col-span-2 space-y-1">
                            <span className="text-[10px] text-neutral-450 uppercase font-bold block">Demonstrativo</span>
                            <div className="text-[10px] text-neutral-500 font-medium font-sans">
                              <p>Base: R$ {res.base_price?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                              <p>Frete: R$ {res.freight_price?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                              <p>Taxa: R$ {res.site_fee?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</p>
                            </div>
                            <p className="font-extrabold text-brand-teal font-mono">
                              Total: R$ {res.total_price?.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                            </p>
                          </div>

                          <div className="md:col-span-2 flex flex-col gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const targetEmail = session.userType === "cliente" ? supplierObj?.contactEmail : res.client_email;
                                if (targetEmail) {
                                  setExternalActiveChat({ supplierEmail: targetEmail });
                                }
                              }}
                              className="w-full py-2 bg-brand-charcoal text-[#F5F2EC] hover:bg-neutral-850 text-[10px] font-black uppercase rounded-xl border-none cursor-pointer transition-colors shadow-xs text-center"
                            >
                              Abrir Chat
                            </button>

                            {session.userType === "cliente" && (
                              <button
                                type="button"
                                onClick={() => handleCancelReservation(res)}
                                className="w-full py-2 bg-rose-50 hover:bg-rose-100 text-brand-red text-[10px] font-black uppercase rounded-xl border border-rose-200 cursor-pointer transition-colors text-center"
                              >
                                Cancelar Aluguel
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    });
                  })()}
                </div>
              </div>
            )}
          </motion.div>
        )}

      </main>

      <footer className="w-full bg-[#4B4B4B] text-brand-cream py-10 px-4 mt-12 border-t-2 border-[#C6A56B]/40 selection:bg-white selection:text-brand-charcoal">
        <div className="max-w-7xl w-full mx-auto flex flex-col md:flex-row justify-between items-center gap-6 text-xs font-semibold">
          
          <div className="flex items-center gap-2.5 select-none opacity-85">
            <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center overflow-hidden shrink-0">
              <span className="text-[8px] font-black tracking-tight text-neutral-300 font-mono">VNTG</span>
            </div>
            <span className="font-serif font-black text-xs tracking-wider uppercase">VINTAGO BRASIL</span>
          </div>

          <span className="text-[11px] text-[#C6A56B] text-center max-w-md font-sans opacity-95">
            © 2026 Vintago LTDA. Soluções e Backup de emergência em tempo real de carros clássicos vintage em momentos ceremonias. NextGen Code.
          </span>

          <div className="flex gap-4 uppercase tracking-wider text-[10px] text-[#F5F2EC] opacity-80">
            <a href="#" className="hover:text-brand-gold transition-colors" onClick={(e) => e.preventDefault()}>Sobre nós</a>
            <a href="#" className="hover:text-brand-gold transition-colors" onClick={(e) => e.preventDefault()}>Suporte</a>
            <a href="#" className="hover:text-brand-gold transition-colors" onClick={(e) => {
              e.preventDefault();
              if (session.userType === "cliente") {
                setShowSOSModal(true);
              } else {
                setActionWarning({
                  type: "sos",
                  message: "Para disparar um alerta SOS de backup emergencial, você precisa estar logado com uma conta de Cliente. Crie uma conta ou faça login!"
                });
              }
            }}>Emergências</a>
          </div>

        </div>
      </footer>

      {/* -------------------- MODAIS DE PAGAMENTO CHAT E DETALHES -------------------- */}
      <AnimatePresence>
        {activeSupplierId && activeSupplier && (
          <SupplierDetailModal
            supplier={activeSupplier}
            onClose={() => setActiveSupplierId(null)}
            onStartChat={(email, item, dates) => {
              setActiveSupplierId(null);
              setExternalActiveChat({ supplierEmail: email, item, dates });
            }}
            onAddReview={(supId, rItem) => {
              const newReview = {
                id: `rev-${Date.now()}`,
                author: rItem.author,
                company: rItem.company,
                rating: rItem.rating,
                comment: rItem.comment,
                date: "27/05/2026"
              };
              
              setSuppliers(prev => prev.map(s => {
                if (s.id === supId) {
                  const updatedReviews = [newReview, ...(s.reviews || [])];
                  const total = updatedReviews.reduce((sum, current) => sum + current.rating, 0);
                  const updatedRating = total / updatedReviews.length;

                  const updatedNode = {
                    ...s,
                    reviews: updatedReviews,
                    reviewsCount: updatedReviews.length,
                    rating: updatedRating
                  };
                  dbRepo.saveSupplier(updatedNode).catch(e => console.error(e));
                  return updatedNode;
                }
                return s;
              }));
            }}
            session={session}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSOSModal && (
          <SOSRequestModal
            categories={CATEGORIES}
            onClose={() => setShowSOSModal(false)}
            onSOSSubmit={handleSOSSubmit}
            session={session}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSupplierSOSModal && (
          <SupplierSOSModal
            categories={CATEGORIES}
            onClose={() => setShowSupplierSOSModal(false)}
            onTriggerAlert={(simSOS) => {
              const resCoords = resolveLocationCoordinates(simSOS.address);

              const fullSim: EmergencyRequest = {
                ...simSOS,
                lat: resCoords.lat + (Math.random() - 0.5) * 0.003,
                lng: resCoords.lng + (Math.random() - 0.5) * 0.003
              };

              setEmergencyRequests(prev => [fullSim, ...prev]);
              dbRepo.saveEmergencyRequest(fullSim).catch(e => console.error(e));
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSignUpModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSignUpModal(null)}
              className="absolute inset-0 bg-brand-charcoal/40 backdrop-blur-md"
            />

            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 15 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 15 }}
              className="relative w-full max-w-lg bg-white rounded-[32px] p-6 sm:p-8 border border-neutral-150 shadow-2xl z-10 max-h-[90vh] overflow-y-auto no-scrollbar space-y-6 text-xs text-[#4B4B4B] font-bold"
            >
              <div className="flex justify-between items-start">
                <div className="space-y-1">
                  <h3 className="font-serif font-black text-xl text-brand-charcoal">
                    Cadastro de {showSignUpModal === "cliente" ? "Cliente (Noivos)" : "Proprietário de Garagem"}
                  </h3>
                  <p className="text-neutral-400 font-semibold text-xs leading-normal">
                    Preencha os dados abaixo. Sua privacidade é garantida com acesso direto sem tarifas ocultas.
                  </p>
                </div>
                <button 
                  onClick={() => setShowSignUpModal(null)}
                  className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 hover:text-black cursor-pointer border-none"
                >
                  ✕
                </button>
              </div>

              <div className="p-4 bg-brand-cream/40 rounded-2xl border border-[#C6A56B]/20 space-y-3">
                <p className="text-[10px] font-black text-neutral-400 uppercase tracking-wider block">🔑 Já possui cadastro no Vintago?</p>
                <form onSubmit={handleLoginSubmit} className="space-y-2">
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="email"
                      placeholder="Seu e-mail registrado"
                      value={lookupEmail}
                      onChange={(e) => setLookupEmail(e.target.value)}
                      className="flex-grow p-2.5 bg-white border border-neutral-200 rounded-xl font-semibold focus:outline-none focus:border-brand-teal transition-all"
                      required
                    />
                    <input
                      type="password"
                      placeholder="Senha de Acesso"
                      value={lookupPassword}
                      onChange={(e) => setLookupPassword(e.target.value)}
                      className="flex-grow sm:w-44 p-2.5 bg-white border border-neutral-200 rounded-xl font-semibold focus:outline-none focus:border-brand-teal transition-all"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isLookingUp}
                    className="w-full py-2.5 bg-brand-charcoal text-brand-cream hover:bg-neutral-800 rounded-xl uppercase tracking-wider tracking-tight cursor-pointer font-extrabold flex items-center justify-center gap-1 border-none transition-colors"
                  >
                    {isLookingUp ? "Buscando..." : "Entrar com Senha de Segurança"}
                  </button>
                </form>
                {lookupError && (
                  <p className="text-[10px] text-brand-red font-black leading-none">{lookupError}</p>
                )}
              </div>

              {showSignUpModal === "cliente" ? (
                <form onSubmit={handleClientSignUp} className="space-y-3.5">
                  <div className="space-y-1">
                    <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome Completo</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: Amanda Albuquerque"
                      value={cliNome}
                      onChange={(e) => setCliNome(e.target.value)}
                      className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">E-mail Comercial</label>
                      <input 
                        type="email" 
                        required
                        placeholder="Ex: amanda@gmail.com"
                        value={cliEmail}
                        onChange={(e) => setCliEmail(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Senha de Segurança</label>
                      <input 
                        type="password" 
                        required
                        minLength={4}
                        placeholder="Mín. 4 caract."
                        value={cliPassword}
                        onChange={(e) => setCliPassword(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-neutral-400 uppercase text-[9px] block">WhatsApp de Contato</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: (11) 98888-2222"
                      value={cliTelefone}
                      onChange={(e) => setCliTelefone(e.target.value)}
                      className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-neutral-400 uppercase text-[9px] block">Localidade do Evento ou Coordenadas (SC)</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: América, Joinville - SC ou -26.2891, -48.8492"
                      value={cliLocalizacao}
                      onChange={(e) => setCliLocalizacao(e.target.value)}
                      className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl text-neutral-800 text-xs font-bold"
                    />
                    <p className="text-[9px] text-[#C6A56B] bg-neutral-50 p-2.5 rounded-xl border border-neutral-100 italic font-medium mt-1 leading-normal">
                      💡 <b>Localização Exata</b>: Digite seu bairro no Sul do país ou cole coordenadas do Google Maps (Ex: <code>-26.2891, -48.8492</code>). O sistema posicionará perfeitamente o seu chamado no radar interativo!
                    </p>
                  </div>

                  <button 
                    type="submit"
                    className="w-full py-4 bg-brand-teal hover:bg-[#158C91] text-white font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none transition-transform active:scale-97"
                  >
                    Registrar Perfil Cliente
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSupplierSignUp} className="space-y-3.5">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome da Garagem Vintage</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: Classic Car Marriage Experience"
                        value={supNomeGaragem}
                        onChange={(e) => setSupNomeGaragem(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome do Dono / Colecionador</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: Ricardo Bel Air"
                        value={supNomeProprietario}
                        onChange={(e) => setSupNomeProprietario(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">E-mail Comercial</label>
                      <input 
                        type="email" 
                        required
                        placeholder="Ex: vendas@classicmarriages.com"
                        value={supEmail}
                        onChange={(e) => setSupEmail(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Senha de Segurança</label>
                      <input 
                        type="password" 
                        required
                        minLength={4}
                        placeholder="Digite sua senha"
                        value={supPassword}
                        onChange={(e) => setSupPassword(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">WhatsApp Comercial</label>
                      <input 
                        type="text" 
                        required
                        placeholder="Ex: (11) 98765-0102"
                        value={supTelefone}
                        onChange={(e) => setSupTelefone(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Código de Fornecedor</label>
                      <input 
                        type="password" 
                        required
                        placeholder="Código de acesso"
                        value={supSecurityCode}
                        onChange={(e) => setSupSecurityCode(e.target.value)}
                        className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl text-neutral-800 text-xs font-bold font-sans"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="font-bold text-neutral-400 uppercase text-[9px] block">Bairro Sede ou Coordenadas de GPS (SC)</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Ex: América, Joinville - SC ou -26.3015, -48.8434"
                      value={supLocalizacao}
                      onChange={(e) => setSupLocalizacao(e.target.value)}
                      className="w-full p-2.5 bg-[#F5F2EC]/40 border rounded-xl text-neutral-800 text-xs font-bold"
                    />
                    <p className="text-[9px] text-[#C6A56B] bg-neutral-50 p-2.5 rounded-xl border border-neutral-100 italic font-medium mt-1 leading-normal">
                      💡 <b>Sua Garagem no Mapa</b>: Digite seu bairro principal em Joinville, Araquari ou Floripa, ou simplesmente cole as coordenadas do Google Maps (Ex: <code>-26.3015, -48.8434</code>) para que os noivos vejam seu pino posicionado.
                    </p>
                  </div>

                  <button 
                    type="submit"
                    className="w-full py-4 bg-brand-charcoal text-brand-cream hover:bg-neutral-800 font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none transition-transform active:scale-97"
                  >
                    Registrar Garagem e Entrar
                  </button>
                </form>
              )}

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {actionWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActionWarning(null)}
              className="absolute inset-0 bg-[#4B4B4B]/35 backdrop-blur-md"
            />
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="relative w-full max-w-sm bg-white text-brand-charcoal rounded-[32px] p-6 text-center space-y-4 border border-neutral-100 shadow-2xl z-15"
            >
              <div className="w-12 h-12 bg-[#F5F2EC] rounded-full flex items-center justify-center text-xl text-brand-gold mx-auto border border-[#C6A56B]/20">
                🔒
              </div>
              <div className="space-y-1">
                <h4 className="font-serif font-black text-[#4B4B4B] text-base leading-snug">Acesso Restrito</h4>
                <p className="text-neutral-500 text-xs font-semibold leading-relaxed">
                  {actionWarning.message}
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-2 text-xs font-bold font-sans">
                {actionWarning.type === "anunciar" ? (
                  <button
                    onClick={() => {
                      setActionWarning(null);
                      setShowSignUpModal("fornecedor");
                    }}
                    className="w-full py-3 bg-brand-charcoal hover:bg-neutral-850 text-white rounded-full uppercase tracking-wider text-[10px] cursor-pointer border-none"
                  >
                    Criar conta de Fornecedor
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setActionWarning(null);
                      setShowSignUpModal("cliente");
                    }}
                    className="w-full py-3 bg-brand-charcoal hover:bg-neutral-850 text-white rounded-full uppercase tracking-wider text-[10px] cursor-pointer border-none"
                  >
                    Criar conta de Cliente
                  </button>
                )}
                
                <button
                  onClick={() => setActionWarning(null)}
                  className="w-full py-2.5 bg-neutral-200 hover:bg-neutral-300 text-neutral-700 rounded-full uppercase tracking-wider text-[10px] cursor-pointer border-none"
                >
                  {actionWarning.type === "sos" ? "Fechar" : "Continuar Buscando Carros"}
                </button>
              </div>

            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSidebar && (
          <div className="fixed inset-0 z-50 overflow-hidden">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowSidebar(false)}
              className="absolute inset-0 bg-neutral-900/40 backdrop-blur-sm"
            />
            <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
              <motion.div
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ type: "spring", damping: 25, stiffness: 220 }}
                className="w-screen max-w-sm bg-white border-l border-neutral-100 flex flex-col justify-between shadow-2xl relative text-xs text-[#4B4B4B] font-bold font-sans"
              >
                <div className="p-6 border-b border-neutral-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span>⚙️</span>
                    <div>
                      <h4 className="font-serif font-black text-brand-charcoal text-base leading-none">Painel de Controle</h4>
                      <p className="text-[10px] text-neutral-400 font-bold uppercase mt-1">Conta: {session.userType === "cliente" ? "Cliente" : "Proprietário"}</p>
                    </div>
                  </div>
                  <button 
                    onClick={() => setShowSidebar(false)}
                    className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 border-none cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-6 flex-grow overflow-y-auto space-y-6">
                  
                  <div className="p-3.5 bg-brand-cream/65 rounded-2xl border border-neutral-150 flex items-center gap-3">
                    <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center text-xs font-black text-brand-charcoal shrink-0 border uppercase font-sans">
                      {(() => {
                        const name = session.userType === "cliente" 
                          ? session.clienteData?.nomeCompleto 
                          : session.fornecedorData?.nomeGaragem;
                        return getInitials(name || "U");
                      })()}
                    </div>
                    <div>
                      <h5 className="font-black text-neutral-900 text-xs text-ellipsis truncate max-w-[170px]">
                        {session.userType === "cliente" ? session.clienteData?.nomeCompleto : session.fornecedorData?.nomeGaragem}
                      </h5>
                      <p className="text-[9px] text-brand-gold uppercase font-bold mt-0.5 leading-none">
                        Local: {session.userType === "cliente" ? session.clienteData?.endereco : session.fornecedorData?.endereco}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <span className="text-[10px] text-neutral-400 uppercase tracking-widest block font-bold block">Minha Ficha Segura:</span>
                    
                    <div className="flex flex-col gap-2">
                      <button
                        onClick={() => {
                          setActiveRoute("perfil");
                          setShowSidebar(false);
                        }}
                        className={`w-full p-3.5 rounded-xl text-left border-none flex items-center gap-2 transition-all cursor-pointer ${
                          activeRoute === "perfil" 
                            ? "bg-brand-charcoal text-white font-extrabold" 
                            : "bg-[#F5F2EC]/40 text-neutral-700 hover:bg-[#F5F2EC]/80"
                        }`}
                      >
                        <User className="w-4 h-4 text-current" />
                        <div>
                          <p className="leading-none text-xs font-bold">Meu Perfil</p>
                          <p className={`text-[9px] mt-0.5 font-normal ${activeRoute === "perfil" ? "text-neutral-300" : "text-neutral-400"}`}>Configurações, e-mail e endereço</p>
                        </div>
                      </button>

                      <button
                        onClick={() => {
                          setActiveRoute("meus_alugueis");
                          setShowSidebar(false);
                        }}
                        className={`w-full p-3.5 rounded-xl text-left border-none flex items-center gap-2 transition-all cursor-pointer ${
                          activeRoute === "meus_alugueis" 
                            ? "bg-brand-charcoal text-white font-extrabold" 
                            : "bg-[#F5F2EC]/40 text-neutral-700 hover:bg-[#F5F2EC]/80"
                        }`}
                      >
                        <Package className="w-4 h-4 text-current" />
                        <div>
                          <p className="leading-none text-xs font-bold">
                            {session.userType === "cliente" ? "Meus Aluguéis" : "Reservas Recebidas"}
                          </p>
                          <p className={`text-[9px] mt-0.5 font-normal ${activeRoute === "meus_alugueis" ? "text-neutral-300" : "text-neutral-440"}`}>
                            {session.userType === "cliente" ? "Gerenciar meus pedidos e recibos" : "Visualizar locações de carros contratados"}
                          </p>
                        </div>
                      </button>

                      {session.userType === "fornecedor" && (
                        <>
                          <button
                            onClick={() => {
                              setActiveRoute("produtos");
                              setShowSidebar(false);
                            }}
                            className={`w-full p-3.5 rounded-xl text-left border-none flex items-center gap-2 transition-all cursor-pointer ${
                              activeRoute === "produtos" 
                                ? "bg-brand-charcoal text-white font-extrabold" 
                                : "bg-[#F5F2EC]/40 text-neutral-700 hover:bg-[#F5F2EC]/80"
                            }`}
                          >
                            <Calendar className="w-4 h-4 text-current" />
                            <div>
                              <p className="leading-none text-xs font-bold">Frota & Calendário</p>
                              <p className={`text-[9px] mt-0.5 font-normal ${activeRoute === "produtos" ? "text-neutral-300" : "text-neutral-400"}`}>Gerenciar veículos, preços e reservas</p>
                            </div>
                          </button>

                          <button
                            onClick={() => {
                              setActiveRoute("sos_dashboard");
                              setShowSidebar(false);
                            }}
                            className={`w-full p-3.5 rounded-xl text-left border-none flex items-center gap-2 transition-all cursor-pointer ${
                              activeRoute === "sos_dashboard" 
                                ? "bg-brand-red text-white font-extrabold" 
                                : "bg-rose-50 text-brand-red hover:bg-rose-100"
                            }`}
                          >
                            <AlertCircle className="w-4 h-4 text-current animate-pulse" />
                            <div>
                              <p className="leading-none text-xs font-bold">Central SOS & Mapa</p>
                              <p className={`text-[9px] mt-0.5 font-normal ${activeRoute === "sos_dashboard" ? "text-rose-100" : "text-rose-400 font-semibold"}`}>Visualizar chamados de emergência de noivos</p>
                            </div>
                          </button>
                        </>
                      )}

                      <button
                        onClick={() => {
                          setActiveRoute("hub");
                          setShowSidebar(false);
                        }}
                        className={`w-full p-3.5 rounded-xl text-left border-none flex items-center gap-2 transition-all cursor-pointer ${
                          activeRoute === "hub" 
                            ? "bg-brand-charcoal text-white font-extrabold" 
                            : "bg-[#F5F2EC]/40 text-neutral-700 hover:bg-[#F5F2EC]/80"
                        }`}
                      >
                        <Eye className="w-4 h-4 text-current" />
                        <div>
                          <p className="leading-none text-xs font-bold">Ver Catálogo do Hub</p>
                          <p className={`text-[9px] mt-0.5 font-normal ${activeRoute === "hub" ? "text-neutral-300" : "text-neutral-400"}`}>Voltar para a página e busca principal</p>
                        </div>
                      </button>

                    </div>
                  </div>

                  <div className="p-4 bg-[#F5F2EC]/60 border rounded-2xl text-[11px] text-neutral-400 leading-normal">
                    <span className="font-extrabold text-[#4B4B4B] uppercase text-[9px] block tracking-wide mb-1">Banco de Dados Sabor Clássico:</span>
                    As garagens, frotas e chamados de socorro SOS persistem no seu navegador local em tempo real. Banco de dados SQL compatível para expansão imediata no Supabase Cloud por meio de comandos SQL integrados.
                  </div>

                </div>

                <div className="p-6 bg-neutral-50 border-t border-neutral-100 flex flex-col gap-2">
                  <button
                    onClick={handleLogOut}
                    className="w-full py-3 bg-brand-red text-white font-extrabold text-xs rounded-full uppercase tracking-wider cursor-pointer border-none text-center"
                  >
                    Sair da Conta 🚪
                  </button>
                </div>

              </motion.div>
            </div>
          </div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {activePayment && (
          <PaymentModal
            item={activePayment.item}
            dates={activePayment.dates}
            supplier={activePayment.supplier}
            session={session}
            onClose={() => setActivePayment(null)}
            onPaymentSuccess={() => {
              loadData();
            }}
          />
        )}
      </AnimatePresence>

      <ChatWidget
        session={session}
        suppliers={suppliers}
        onOpenSignUp={(role) => setShowSignUpModal(role)}
        onOpenPayment={(item, dates, supplier) => {
          setActivePayment({ item, dates, supplier });
        }}
        externalActiveChat={externalActiveChat}
        clearExternalChat={() => setExternalActiveChat(null)}
      />

    </div>
  );
}
