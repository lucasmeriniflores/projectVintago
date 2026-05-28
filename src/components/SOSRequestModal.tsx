import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, AlertCircle, MapPin, Send, Trash2, CheckCircle2, User } from "lucide-react";
import { Category, EmergencyRequest, UserSession } from "../types";
import { dbRepo } from "../lib/dbRepo";

interface SOSRequestModalProps {
  categories: Category[];
  onClose: () => void;
  onSOSSubmit: (categoryId: string, itemDescription: string) => void;
  session: UserSession;
}

export function SOSRequestModal({ categories, onClose, onSOSSubmit, session }: SOSRequestModalProps) {

  const [selectedCategory, setSelectedCategory] = useState("classicos");
  const [reasonDescription, setReasonDescription] = useState("");
  const [emergencyAlerts, setEmergencyAlerts] = useState<EmergencyRequest[]>([]);


  const [clientProfile, setClientProfile] = useState<any>(null);

  useEffect(() => {
    let currentEmail = "";
    if (session.userType === "cliente" && session.clienteData) {
      setClientProfile(session.clienteData);
      currentEmail = session.clienteData.email;
    } else {

      const keys = Object.keys(localStorage);
      const profileKey = keys.find(k => k.startsWith("vintago_profile_"));
      if (profileKey) {
        try {
          const val = JSON.parse(localStorage.getItem(profileKey) || "");
          if (val && val.role === "cliente") {
            setClientProfile(val.data);
            currentEmail = val.data.email;
          }
        } catch (err) {
          console.error(err);
        }
      }
    }

    dbRepo.getEmergencyRequests().then(alerts => {
      if (session.userType === "fornecedor") {
        setEmergencyAlerts(alerts);
      } else if (currentEmail) {
        setEmergencyAlerts(alerts.filter(a => a.creatorEmail === currentEmail));
      } else {
        setEmergencyAlerts([]);
      }
    });
  }, [session]);

  const handleCreateRequest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonDescription.trim()) return;

    onSOSSubmit(selectedCategory, reasonDescription);
    
    setTimeout(() => {
      dbRepo.getEmergencyRequests().then(alerts => {
        const currentEmail = session.clienteData?.email || clientProfile?.email;
        if (session.userType === "fornecedor") {
          setEmergencyAlerts(alerts);
        } else if (currentEmail) {
          setEmergencyAlerts(alerts.filter(a => a.creatorEmail === currentEmail));
        } else {
          setEmergencyAlerts([]);
        }
      });
    }, 200);

    setReasonDescription("");
  };

  const handleDeleteRequest = async (id: string) => {
    if (window.confirm("Deseja marcar essa emergência como Resolvida e removê-la do mapa?")) {
      const updated = await dbRepo.deleteEmergencyRequest(id);
      
      const currentEmail = session.clienteData?.email || clientProfile?.email;
      if (session.userType === "fornecedor") {
        setEmergencyAlerts(updated);
      } else if (currentEmail) {
        setEmergencyAlerts(updated.filter(a => a.creatorEmail === currentEmail));
      } else {
        setEmergencyAlerts([]);
      }
      
      alert("Emergência de desabastecimento resolvida e removida com sucesso!");
      window.dispatchEvent(new Event("vintago_sos_updated"));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-neutral-900/40 backdrop-blur-md"
      />

      <motion.div
        initial={{ scale: 0.95, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.95, opacity: 0, y: 20 }}
        className="relative w-full max-w-2xl bg-white text-zinc-900 rounded-[32px] p-6 sm:p-8 shadow-2xl border border-neutral-100 z-10 max-h-[92vh] overflow-y-auto no-scrollbar grid grid-cols-1 md:grid-cols-12 gap-6"
      >
        <div className="md:col-span-7 space-y-5">
          <div className="flex justify-between items-center">
            <div className="space-y-0.5">
              <span className="text-[10px] bg-rose-50 text-brand-red font-black uppercase px-2.5 py-1 rounded-md border border-rose-100/60 inline-flex items-center gap-1.5 animate-pulse">
                Central de Backup Emergencial <AlertCircle className="w-3.5 h-3.5" />
              </span>
              <h3 className="font-serif font-bold text-neutral-950 text-xl tracking-tight">Disparar Alerta SOS</h3>
              <p className="text-neutral-400 text-xs font-semibold">
                O veículo programado quebrou no trajeto ou noivos ficaram sem carro? Acione o socorro e garages vizinhas responderão na mesma hora!
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateRequest} className="space-y-4 text-xs font-semibold">
            <div className="p-3 bg-neutral-50 rounded-xl border border-neutral-100 flex items-center gap-2">
              <User className="w-4 h-4 text-brand-teal shrink-0" />
              <div>
                <p className="text-[10px] text-neutral-400 font-bold uppercase leading-none">Contratante do Casamento</p>
                <p className="text-neutral-800 font-extrabold mt-0.5 font-sans">
                  {clientProfile?.nomeCompleto || "Noivos do Evento"} ({clientProfile?.nomeEmpresa || "Seu Casamento"})
                </p>
                <p className="text-[9px] text-neutral-550 font-medium">Localização cadastrada: <b>{clientProfile?.endereco || "América, Joinville - SC"}</b></p>
              </div>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Modelo de Carro Clássico Desejado</label>
              <select 
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-bold font-sans cursor-pointer focus:bg-white focus:border-brand-teal transition-all"
              >
                {categories.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="font-bold text-neutral-400 uppercase text-[9px] block">Detalhes do ocorrido (Motivo da Falha / Onde Enviar)</label>
              <textarea 
                rows={3}
                required
                value={reasonDescription}
                onChange={(e) => setReasonDescription(e.target.value)}
                placeholder="Ex: O motor do Ford 1929 falhou a 2km da igreja. Noiva aguardando no veículo no acostamento com chuva... Precisamos de um conversível ou clássico de backup agora!"
                className="w-full p-3 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-medium focus:bg-white focus:border-brand-teal transition-all resize-none font-sans"
              />
            </div>

            <button 
              type="submit"
              className="w-full py-4 bg-brand-red hover:bg-rose-700 text-white font-extrabold rounded-full text-xs transition-colors uppercase tracking-wider flex items-center justify-center gap-1.5 shadow-md shadow-brand-red/15 cursor-pointer border-none"
            >
              <Send className="w-4 h-4 text-white" />
              <span>CONFIRMAR E DISPARAR ALERTA SOS</span>
            </button>
          </form>
        </div>

        <div className="md:col-span-5 bg-neutral-50 p-5 rounded-2xl flex flex-col justify-between">
          <div className="space-y-4">
            <div>
              <h4 className="font-bold text-brand-charcoal text-xs uppercase tracking-wider pb-2 border-b border-neutral-200">
                Gerenciar Meus SOS Ativos
              </h4>
              <p className="text-[10px] text-neutral-400 font-medium leading-relaxed mt-1">
                Para resolver conflitos de segurança, apague seus alertas logo após fechar o backup com um proprietário.
              </p>
            </div>

            <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
              {emergencyAlerts.length === 0 ? (
                <div className="text-center py-12 text-neutral-400 italic font-medium">
                  <CheckCircle2 className="w-8 h-8 text-[#1CA4A9]/40 mx-auto" />
                  <p className="text-[10px] mt-2 font-bold uppercase tracking-wider text-neutral-400">Sem alarmes ativos!</p>
                </div>
              ) : (
                emergencyAlerts.map((alt) => (
                  <div key={alt.id} className="bg-white p-3 rounded-xl border border-neutral-200/60 shadow-xs text-[11px] font-sans">
                    <div className="flex justify-between items-start gap-1">
                      <span className="font-black text-brand-charcoal truncate max-w-[80%]">{alt.companyName}</span>
                      <button 
                        onClick={() => handleDeleteRequest(alt.id)}
                        className="text-neutral-400 hover:text-brand-red bg-transparent border-none cursor-pointer p-0.5 rounded transition-all"
                        title="Marcar como Resolvido / Excluir"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-[10px] text-neutral-400 font-bold uppercase mt-1">{alt.categoryName}</p>
                    <p className="text-neutral-500 font-medium line-clamp-2 italic leading-relaxed mt-1">"{alt.itemDescription}"</p>
                    <p className="text-[10px] text-neutral-400 font-semibold mt-2 flex items-center gap-0.5">
                      <MapPin className="w-2.5 h-2.5 text-brand-gold shrink-0" />
                      <span>{alt.address}</span>
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-neutral-200 flex justify-end">
            <button 
              onClick={onClose}
              className="py-2.5 px-6 bg-neutral-200 hover:bg-neutral-300 rounded-full font-bold text-xs text-neutral-700 uppercase tracking-wider transition-colors cursor-pointer border-none"
            >
              Fechar Painel
            </button>
          </div>
        </div>

      </motion.div>
    </div>
  );
}
