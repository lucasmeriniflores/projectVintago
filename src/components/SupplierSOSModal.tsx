import React, { useState } from "react";
import { X, Send, MapPin, AlertCircle } from "lucide-react";
import { Category, EmergencyRequest } from "../types";

interface SupplierSOSModalProps {
  categories: Category[];
  onClose: () => void;
  onTriggerAlert: (newRequest: Omit<EmergencyRequest, "lat" | "lng">) => void;
}

export function SupplierSOSModal({ categories, onClose, onTriggerAlert }: SupplierSOSModalProps) {
  const [companyName, setCompanyName] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("classicos");
  const [description, setDescription] = useState("");
  const [selectedNeighborhood, setSelectedNeighborhood] = useState("América, Joinville - SC");

  const NEIGHBORHOODS = [
    "América, Joinville - SC",
    "Glória, Joinville - SC",
    "Centro, Joinville - SC",
    "Distrito Industrial, Joinville - SC",
    "Centro, Araquari - SC",
    "Itapocu, Araquari - SC",
    "Jurerê, Florianópolis - SC",
    "Lagoa da Conceição, Florianópolis - SC",
    "Centro, Florianópolis - SC",
    "Trindade, Florianópolis - SC",
    "Coqueiros, Florianópolis - SC"
  ];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !description.trim()) return;

    const catObj = categories.find(c => c.id === selectedCategory);
    const categoryName = catObj ? catObj.name : "Clássico";

    onTriggerAlert({
      id: `sos-simulated-${Date.now()}`,
      companyName,
      categoryName,
      categoryId: selectedCategory,
      itemDescription: description,
      address: selectedNeighborhood,
      timestamp: "Agora mesmo"
    });

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-neutral-900/40 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-md bg-white text-neutral-950 rounded-[32px] p-6 shadow-2xl border border-neutral-100 z-10 space-y-5">
        <div className="flex justify-between items-center text-brand-charcoal">
          <div className="flex items-center gap-1.5 text-brand-red">
            <AlertCircle className="w-5 h-5 text-current animate-pulse" />
            <span className="font-extrabold text-sm tracking-tight uppercase">Simulador de Alertas SOS</span>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-500 border-none cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 text-xs font-semibold">
          <div className="space-y-1">
            <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome da Noiva / Casamento Comercial</label>
            <input 
              type="text" 
              required
              placeholder="Ex: Noivos Amanda & Caio"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Categoria Necessária</label>
              <select 
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Cidade / Bairro (SC)</label>
              <select 
                value={selectedNeighborhood}
                onChange={(e) => setSelectedNeighborhood(e.target.value)}
                className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
              >
                {NEIGHBORHOODS.map(n => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="font-bold text-neutral-400 uppercase text-[9px] block">O que aconteceu no trajeto (Motivo do SOS)</label>
            <textarea 
              rows={3}
              required
              placeholder="Ex: Motor fundiu a caminho do salão de festas! Precisamos de backup urgente..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none resize-none font-sans"
            />
          </div>

          <button 
            type="submit"
            className="w-full py-4 bg-brand-red text-white font-extrabold rounded-full transition-transform active:scale-98 uppercase tracking-wider cursor-pointer border-none flex items-center justify-center gap-1.5"
          >
            <span>Emitir Alerta Simulado no Mapa</span>
          </button>
        </form>
      </div>
    </div>
  );
}
