import React, { useState, useEffect, useRef } from "react";
import { MessageSquare, Send, X, ArrowLeft, Calendar, Shield, User, DollarSign } from "lucide-react";
import { UserSession, Supplier, CatalogItem } from "../types";
import { dbRepo } from "../lib/dbRepo";

function getInitials(name: string): string {
  if (!name) return "";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0) return "";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export interface ChatMessage {
  id: string;
  sender_email: string;
  receiver_email: string;
  message: string;
  item_id?: string;
  selected_dates?: string[];
  created_at: string;
}

interface ChatWidgetProps {
  session: UserSession;
  suppliers: Supplier[];
  onOpenSignUp: (role: "cliente" | "fornecedor") => void;
  onOpenPayment: (item: CatalogItem, dates: string[], supplier: Supplier) => void;
  externalActiveChat?: { supplierEmail: string; item?: CatalogItem; dates?: string[] } | null;
  clearExternalChat?: () => void;
}

export function ChatWidget({
  session,
  suppliers,
  onOpenSignUp,
  onOpenPayment,
  externalActiveChat,
  clearExternalChat
}: ChatWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeChatEmail, setActiveChatEmail] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messageText, setMessageText] = useState("");
  const [conversations, setConversations] = useState<string[]>([]);

  const [proposalItem, setProposalItem] = useState<CatalogItem | null>(null);
  const [proposalDates, setProposalDates] = useState<string[]>([]);

  const messageEndRef = useRef<HTMLDivElement>(null);

  const currentUserEmail = session.userType === "cliente" 
    ? session.clienteData?.email 
    : session.fornecedorData?.email;


  useEffect(() => {
    if (!isOpen || !activeChatEmail || !currentUserEmail) return;

    const fetchMsgs = async () => {
      try {
        const msgs = await dbRepo.getChatMessages(currentUserEmail, activeChatEmail);
        setMessages(msgs);
      } catch (err) {
        console.error(err);
      }
    };

    fetchMsgs();
    const interval = setInterval(fetchMsgs, 3000);
    return () => clearInterval(interval);
  }, [isOpen, activeChatEmail, currentUserEmail]);

  useEffect(() => {
    if (!currentUserEmail) return;

    const loadConversations = async () => {
      try {
        const allMsgs = await dbRepo.getAllUserMessages(currentUserEmail);
        const contactEmails = new Set<string>();
        allMsgs.forEach(m => {
          if (m.sender_email !== currentUserEmail) contactEmails.add(m.sender_email);
          if (m.receiver_email !== currentUserEmail) contactEmails.add(m.receiver_email);
        });
        setConversations(Array.from(contactEmails));
      } catch (err) {
        console.error(err);
      }
    };

    loadConversations();
    const interval = setInterval(loadConversations, 4000);
    return () => clearInterval(interval);
  }, [currentUserEmail, isOpen]);


  useEffect(() => {
    messageEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);


  useEffect(() => {
    if (externalActiveChat) {
      setIsOpen(true);
      setActiveChatEmail(externalActiveChat.supplierEmail);
      if (externalActiveChat.item) {
        setProposalItem(externalActiveChat.item);
      } else {
        setProposalItem(null);
      }
      if (externalActiveChat.dates) {
        setProposalDates(externalActiveChat.dates);
      } else {
        setProposalDates([]);
      }


      if (currentUserEmail && externalActiveChat.dates && externalActiveChat.dates.length > 0 && externalActiveChat.item) {
        const datesStr = externalActiveChat.dates.map(d => d.split("-")[2]).join(", ");
        const prefilledMsg = `Olá! Tenho interesse em reservar o ${externalActiveChat.item.name} para os dias ${datesStr}. Estão disponíveis?`;
        

        dbRepo.getChatMessages(currentUserEmail, externalActiveChat.supplierEmail).then(existing => {
          const hasRecent = existing.some(m => m.message.includes(externalActiveChat.item!.name) && m.message.includes(datesStr));
          if (!hasRecent) {
            dbRepo.sendChatMessage({
              id: `msg-${Date.now()}`,
              sender_email: currentUserEmail,
              receiver_email: externalActiveChat.supplierEmail,
              message: prefilledMsg,
              item_id: externalActiveChat.item!.id,
              selected_dates: externalActiveChat.dates,
              created_at: new Date().toISOString()
            }).then(() => {

              dbRepo.getChatMessages(currentUserEmail, externalActiveChat.supplierEmail).then(setMessages);
            });
          }
        });
      }

      if (clearExternalChat) clearExternalChat();
    }
  }, [externalActiveChat, currentUserEmail, clearExternalChat]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!messageText.trim() || !currentUserEmail || !activeChatEmail) return;

    const newMsg: ChatMessage = {
      id: `msg-${Date.now()}`,
      sender_email: currentUserEmail,
      receiver_email: activeChatEmail,
      message: messageText,
      item_id: proposalItem?.id || undefined,
      selected_dates: proposalDates.length > 0 ? proposalDates : undefined,
      created_at: new Date().toISOString()
    };

    try {
      await dbRepo.sendChatMessage(newMsg);
      setMessages(prev => [...prev, newMsg]);
      setMessageText("");

      if (!conversations.includes(activeChatEmail)) {
        setConversations(prev => [activeChatEmail, ...prev]);
      }
    } catch (err) {
      console.error("Erro ao enviar mensagem:", err);
    }
  };


  const getSupplierInfoByEmail = (email: string) => {
    return suppliers.find(s => s.contactEmail.toLowerCase().trim() === email.toLowerCase().trim());
  };


  const [clientNamesCache, setClientNamesCache] = useState<Record<string, string>>({});
  useEffect(() => {
    conversations.forEach(async (email) => {
      if (clientNamesCache[email]) return;
      const profile = await dbRepo.getUserProfile(email);
      if (profile) {
        const name = profile.role === "cliente" ? profile.data.nomeCompleto : profile.data.nomeGaragem;
        setClientNamesCache(prev => ({ ...prev, [email]: name }));
      }
    });
  }, [conversations]);

  const getChatPartnerName = (email: string) => {
    const sup = getSupplierInfoByEmail(email);
    if (sup) return sup.name;
    return clientNamesCache[email] || email.split("@")[0];
  };

  const currentChatProposal = React.useMemo(() => {

    const reversed = [...messages].reverse();
    const proposalMsg = reversed.find(m => m.item_id && m.selected_dates && m.selected_dates.length > 0);
    if (proposalMsg) {

      const sup = getSupplierInfoByEmail(activeChatEmail || "");
      const item = sup?.catalogItems.find(i => i.id === proposalMsg.item_id);
      return {
        item: item || { name: "Veículo Vintage", price: "A combinar", id: proposalMsg.item_id },
        dates: proposalMsg.selected_dates,
        msgId: proposalMsg.id
      };
    }
    return null;
  }, [messages, activeChatEmail]);

  const [proposalReservedStatus, setProposalReservedStatus] = useState<"available" | "partially_booked" | "paid">("available");
  
  useEffect(() => {
    if (!currentChatProposal || !currentChatProposal.item.id) return;

    dbRepo.getReservations().then(resList => {
      const isPaid = resList.some(r => 
        r.item_id === currentChatProposal.item.id && 
        r.status === "pago" &&
        JSON.stringify(r.reserved_dates) === JSON.stringify(currentChatProposal.dates)
      );
      if (isPaid) {
        setProposalReservedStatus("paid");
      } else {
        const sup = getSupplierInfoByEmail(activeChatEmail || "");
        const item = sup?.catalogItems.find(i => i.id === currentChatProposal.item.id);
        if (item) {
          const anyBooked = currentChatProposal.dates.some(d => item.reservedDates.includes(d));
          setProposalReservedStatus(anyBooked ? "partially_booked" : "available");
        } else {
          setProposalReservedStatus("available");
        }
      }
    });
  }, [currentChatProposal, activeChatEmail, suppliers]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="fixed bottom-6 right-6 w-14 h-14 rounded-full bg-brand-teal text-white flex items-center justify-center shadow-2xl hover:scale-105 transition-all z-50 border-none cursor-pointer"
        title="Abrir Chat Interno"
      >
        <MessageSquare className="w-6 h-6 text-white" />
        {currentUserEmail && conversations.length > 0 && (
          <span className="absolute -top-1 -right-1 w-4 h-4 bg-brand-red text-white text-[9px] font-black rounded-full flex items-center justify-center">
            {conversations.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 w-[360px] sm:w-[400px] h-[500px] bg-brand-cream border border-[#C6A56B]/25 rounded-[32px] shadow-2xl z-50 flex flex-col overflow-hidden font-sans">
      
      <div className="bg-brand-charcoal text-white px-5 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          {activeChatEmail ? (
            <button
              onClick={() => setActiveChatEmail(null)}
              className="bg-transparent border-none text-white hover:text-brand-gold cursor-pointer mr-1"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          ) : (
            <MessageSquare className="w-5 h-5 text-brand-gold" />
          )}
          <div>
            <h4 className="font-serif font-black text-sm uppercase tracking-wider text-brand-cream">
              {activeChatEmail ? getChatPartnerName(activeChatEmail) : "Chat Vintago"}
            </h4>
            <p className="text-[9px] text-neutral-450 font-bold uppercase mt-0.5">
              {currentUserEmail ? "Canal Direto Seguro" : "Entre para Conversar"}
            </p>
          </div>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          className="w-8 h-8 rounded-full bg-white/10 text-white hover:bg-white/20 flex items-center justify-center border-none cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {!currentUserEmail ? (
        <div className="flex-grow p-6 flex flex-col items-center justify-center text-center space-y-4">
          <div className="w-12 h-12 bg-brand-teal/10 rounded-full flex items-center justify-center text-2xl">
            🔒
          </div>
          <div>
            <h5 className="font-serif font-bold text-sm text-brand-charcoal">Conversa Privada</h5>
            <p className="text-neutral-500 text-xs mt-1 font-semibold leading-relaxed">
              Você precisa estar logado para iniciar um chat com colecionadores de carros clássicos.
            </p>
          </div>
          <div className="flex gap-2 w-full text-xs font-bold font-sans">
            <button
              onClick={() => {
                setIsOpen(false);
                onOpenSignUp("cliente");
              }}
              className="flex-grow py-2.5 bg-brand-teal text-white hover:bg-[#158C91] rounded-full border-none cursor-pointer uppercase text-[10px] tracking-wide"
            >
              Entrar como Cliente
            </button>
            <button
              onClick={() => {
                setIsOpen(false);
                onOpenSignUp("fornecedor");
              }}
              className="flex-grow py-2.5 bg-brand-charcoal text-brand-cream hover:bg-neutral-800 rounded-full border-none cursor-pointer uppercase text-[10px] tracking-wide"
            >
              Sou Fornecedor
            </button>
          </div>
        </div>
      ) : !activeChatEmail ? (
        <div className="flex-grow flex flex-col justify-between overflow-hidden">
          <div className="p-4 space-y-3 overflow-y-auto flex-grow">
            <h5 className="text-[10px] font-black text-neutral-400 uppercase tracking-wider mb-2">Mensagens Recentes:</h5>
            {conversations.length === 0 ? (
              <div className="text-center py-20 text-neutral-400 italic space-y-2">
                <p>Nenhuma conversa ativa.</p>
                <p className="text-[9px] not-italic text-neutral-455 font-normal">Navegue na vitrine, abra uma garagem e inicie a negociação direta!</p>
              </div>
            ) : (
              conversations.map(email => (
                <button
                  key={email}
                  onClick={() => setActiveChatEmail(email)}
                  className="w-full p-4 bg-white hover:bg-neutral-550 rounded-2xl border border-neutral-200/50 flex items-center justify-between text-left cursor-pointer transition-all active:scale-98"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-brand-cream rounded-full flex items-center justify-center border text-xs font-black text-brand-charcoal uppercase shadow-inner font-sans shrink-0">
                      {getInitials(getChatPartnerName(email))}
                    </div>
                    <div>
                      <h6 className="font-extrabold text-[#4B4B4B] text-xs">{getChatPartnerName(email)}</h6>
                      {!getSupplierInfoByEmail(email) && (
                        <p className="text-[9px] text-neutral-400 mt-0.5 truncate max-w-[170px]">{email}</p>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] text-brand-teal font-extrabold">Conversar ➜</span>
                </button>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="flex-grow flex flex-col justify-between overflow-hidden bg-white/70">

          {currentChatProposal && (
            <div className="bg-brand-cream border-b border-[#C6A56B]/20 p-3 px-4 flex items-center justify-between text-xs text-[#4B4B4B] shrink-0 font-sans shadow-sm">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-brand-gold" />
                <div>
                  <h6 className="font-black text-[11px] leading-tight uppercase">
                    Proposta: {currentChatProposal.item.name}
                  </h6>
                  <p className="text-[9px] text-neutral-400 mt-0.5 font-bold uppercase">
                    {currentChatProposal.dates.length} dia(s): {currentChatProposal.dates.map(d => d.split("-")[2]).join(", ")}
                  </p>
                </div>
              </div>
              
              {proposalReservedStatus === "paid" ? (
                <span className="bg-emerald-50 text-emerald-700 border border-emerald-100 text-[8px] font-black uppercase px-2 py-1 rounded">
                  Pago ✓
                </span>
              ) : proposalReservedStatus === "partially_booked" ? (
                <span className="bg-rose-50 text-brand-red border border-rose-100 text-[8px] font-black uppercase px-2 py-1 rounded">
                  Indisponível ✕
                </span>
              ) : session.userType === "cliente" ? (
                <button
                  onClick={() => {
                    const supplier = getSupplierInfoByEmail(activeChatEmail);
                    if (supplier) {
                      onOpenPayment(currentChatProposal.item as CatalogItem, currentChatProposal.dates, supplier);
                    }
                  }}
                  className="bg-brand-teal hover:bg-[#158C91] text-white text-[9px] font-black uppercase px-3 py-1.5 rounded-lg border-none cursor-pointer flex items-center gap-1 shadow-sm transition-transform active:scale-95"
                >
                  <DollarSign className="w-3 h-3 text-white" />
                  <span>Fechar Negócio</span>
                </button>
              ) : (
                <span className="bg-amber-50 text-amber-700 border border-amber-100 text-[8px] font-black uppercase px-2 py-1 rounded">
                  Aguardando Cliente...
                </span>
              )}
            </div>
          )}

          <div className="flex-grow p-4 overflow-y-auto space-y-3 flex flex-col bg-[#F5F2EC]/30">
            {messages.map(m => {
              const isMine = m.sender_email === currentUserEmail;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col max-w-[75%] ${isMine ? "self-end items-end" : "self-start items-start"}`}
                >
                  <div
                    className={`p-3 rounded-2xl text-xs font-semibold leading-relaxed ${
                      isMine 
                        ? "bg-brand-charcoal text-brand-cream rounded-tr-none" 
                        : "bg-white text-brand-charcoal rounded-tl-none border border-neutral-200/50 shadow-xs"
                    }`}
                  >
                    <p>{m.message}</p>

                    {m.item_id && m.selected_dates && (
                      <div className={`mt-2 p-2 rounded-xl text-[10px] flex items-center gap-2 border ${
                        isMine 
                          ? "bg-neutral-800 border-neutral-700 text-white" 
                          : "bg-brand-cream/40 border-[#C6A56B]/20 text-[#4B4B4B]"
                      }`}>
                        <Calendar className="w-3.5 h-3.5 text-brand-gold" />
                        <div>
                          <p className="font-extrabold">Reserva de Carro Solicitada</p>
                          <p className="text-[8px] opacity-70">
                            Dias: {m.selected_dates.map(d => d.split("-")[2]).join(", ")}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                  <span className="text-[8px] text-neutral-400 mt-1 font-mono">
                    {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              );
            })}
            <div ref={messageEndRef} />
          </div>

          <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-neutral-100 flex gap-2 shrink-0">
            <input
              type="text"
              value={messageText}
              onChange={(e) => setMessageText(e.target.value)}
              placeholder="Digite sua mensagem..."
              className="flex-grow p-2.5 px-4 bg-neutral-50 hover:bg-neutral-100/60 focus:bg-white text-xs border border-neutral-200 rounded-full outline-none focus:border-brand-teal transition-all font-semibold"
              required
            />
            <button
              type="submit"
              className="w-10 h-10 bg-brand-teal hover:bg-[#158C91] text-white rounded-full flex items-center justify-center shrink-0 border-none cursor-pointer transition-transform active:scale-90 shadow-sm"
              title="Enviar Mensagem"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </form>

        </div>
      )}

    </div>
  );
}
