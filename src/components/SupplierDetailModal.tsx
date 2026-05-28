import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, Star, MapPin, Phone, Mail, Clock, Shield, Calendar as CalendarIcon, CheckCircle2, ChevronLeft, ChevronRight, User, Car } from "lucide-react";
import { Supplier, CatalogItem, Review, UserSession } from "../types";

interface SupplierDetailModalProps {
  supplier: Supplier;
  onClose: () => void;
  onAddReview: (supplierId: string, review: Omit<Review, "id" | "date">) => void;
  onStartChat?: (supplierEmail: string, item?: CatalogItem, dates?: string[]) => void;
  session: UserSession;
}

export function SupplierDetailModal({ supplier, onClose, onAddReview, onStartChat, session }: SupplierDetailModalProps) {
  const [newAuthor, setNewAuthor] = useState("");
  const [newCompany, setNewCompany] = useState("");
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [showReviewForm, setShowReviewForm] = useState(false);

  useEffect(() => {
    if (session?.userType === "cliente" && session.clienteData) {
      setNewAuthor(session.clienteData.nomeCompleto || "");
      setNewCompany("Casamento");
    } else if (session?.userType === "fornecedor" && session.fornecedorData) {
      setNewAuthor(session.fornecedorData.nomeProprietario || "");
      setNewCompany(session.fornecedorData.nomeGaragem || "");
    }
  }, [session]);

  const [photoIndexes, setPhotoIndexes] = useState<Record<string, number>>({});

  const [selectedDates, setSelectedDates] = useState<Record<string, string[]>>({});

  const [currentMonth, setCurrentMonth] = useState(5); 
  const currentYear = 2026;

  const monthNames = [
    "Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho",
    "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"
  ];

  const getDaysInCurrentMonth = () => {
    return new Date(currentYear, currentMonth + 1, 0).getDate();
  };

  const getStartDayOffset = () => {

    const jsDay = new Date(currentYear, currentMonth, 1).getDay();
    return (jsDay + 6) % 7;
  };

  const handleNextPhoto = (itemId: string, max: number) => {
    setPhotoIndexes(prev => {
      const idx = prev[itemId] ?? 0;
      return { ...prev, [itemId]: (idx + 1) % max };
    });
  };

  const handlePrevPhoto = (itemId: string, max: number) => {
    setPhotoIndexes(prev => {
      const idx = prev[itemId] ?? 0;
      return { ...prev, [itemId]: (idx - 1 + max) % max };
    });
  };

  const handleDateSelect = (itemId: string, day: number, reservedDates: string[]) => {
    const monthStr = (currentMonth + 1).toString().padStart(2, "0");
    const dateStr = `2026-${monthStr}-${day.toString().padStart(2, "0")}`;
    if (reservedDates.includes(dateStr)) return;

    setSelectedDates(prev => {
      const currentList = prev[itemId] || [];
      if (currentList.includes(dateStr)) {
        return { ...prev, [itemId]: currentList.filter(d => d !== dateStr) };
      } else {
        return { ...prev, [itemId]: [...currentList, dateStr] };
      }
    });
  };

  const handleReviewSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuthor.trim() || !newCompany.trim() || !newComment.trim()) return;

    onAddReview(supplier.id, {
      author: newAuthor,
      company: newCompany,
      rating: newRating,
      comment: newComment
    });

    setNewAuthor("");
    setNewCompany("");
    setNewRating(5);
    setNewComment("");
    setShowReviewForm(false);
  };

  const renderLogoIcon = (logo: string) => {
    if (logo === "User") {
      return <User className="w-6 h-6 text-brand-teal" />;
    }
    return <Car className="w-6 h-6 text-[#C6A56B]" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-[#4B4B4B]/40 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        transition={{ type: "spring", damping: 25, stiffness: 220 }}
        className="relative w-full max-w-4xl bg-brand-cream text-brand-charcoal rounded-[36px] max-h-[92vh] overflow-y-auto shadow-2xl border border-neutral-200/50 flex flex-col justify-between"
      >

        <div className="sticky top-0 bg-brand-cream/95 backdrop-blur-md z-20 px-6 sm:px-8 py-5 border-b border-[#C6A56B]/20 flex items-center justify-between">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 bg-white rounded-2xl border border-neutral-200 flex items-center justify-center shadow-inner shrink-0">
              {renderLogoIcon(supplier.logo)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-serif font-bold text-lg sm:text-xl text-brand-charcoal tracking-tight leading-none uppercase">
                  {supplier.name}
                </h2>
                {supplier.verified && (
                  <Shield className="w-4 h-4 text-brand-gold fill-brand-gold/10 shrink-0" title="Verificado" />
                )}
              </div>
              <p className="text-[10px] text-neutral-500 font-bold uppercase tracking-wider mt-1 flex items-center gap-1">
                <MapPin className="w-3 h-3 text-brand-gold shrink-0" />
                <span>{supplier.location}</span>
                <span className="text-neutral-300">|</span>
                <span>Dono: <b>{supplier.ownerName || "Não informado"}</b></span>
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-brand-charcoal/10 hover:bg-brand-charcoal text-brand-charcoal hover:text-white flex items-center justify-center border-none transition-all cursor-pointer"
            title="Fechar Detalhes"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 sm:p-8 space-y-8 flex-grow">
          

          <section className="grid grid-cols-1 md:grid-cols-12 gap-6">
            <div className="md:col-span-7 space-y-4">
              <h3 className="font-serif font-bold text-[#C6A56B] text-base uppercase tracking-wider">A Garagem & Coleção</h3>
              <p className="text-xs sm:text-sm text-[#4B4B4B] font-medium leading-relaxed bg-white/60 p-5 rounded-2xl border border-neutral-100">
                {supplier.description}
              </p>
            </div>

            <div className="md:col-span-5 bg-white p-6 rounded-3xl border border-neutral-200/50 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-neutral-100">
                  <span className="text-xs font-bold text-neutral-400 uppercase tracking-wider">Média de Satisfação</span>
                  <div className="flex items-center gap-1 bg-brand-cream/85 px-2.5 py-1 rounded-xl text-brand-charcoal text-xs font-extrabold border border-brand-gold/20">
                    <Star className="w-3.5 h-3.5 fill-brand-gold text-brand-gold" />
                    <span>{supplier.rating.toFixed(1)}</span>
                  </div>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-500 font-semibold">Veículos Disponíveis:</span>
                    <span className="font-extrabold text-brand-charcoal">{supplier.catalogItems?.length || 0} carros</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-500 font-semibold">Despacho de Backup:</span>
                    <span className="font-extrabold text-brand-teal flex items-center gap-1.5 uppercase">
                      <span className="w-1.5 h-1.5 bg-brand-teal rounded-full animate-pulse" />
                      {supplier.fastDelivery ? "Ativo (Entrega Imediata)" : "A Combinar"}
                    </span>
                  </div>
                  {supplier.fastDelivery && (
                    <div className="flex justify-between">
                      <span className="text-neutral-500 font-semibold">Tempo Máximo de SOS:</span>
                      <span className="font-extrabold text-brand-charcoal font-mono">{supplier.deliveryTime}</span>
                    </div>
                  )}
                </div>
              </div>

              <button
                onClick={() => {
                  if (onStartChat) {
                    onStartChat(supplier.contactEmail);
                  }
                }}
                className="w-full py-4 bg-brand-teal hover:bg-[#158C91] text-white font-extrabold rounded-full text-xs transition-colors uppercase tracking-wide text-center block no-underline shadow-md shadow-brand-teal/10 border-none cursor-pointer"
              >
                Negociar Direto com o Dono ➜
              </button>
            </div>

          </section>
          <section className="space-y-6">
            <div className="border-b border-[#C6A56B]/20 pb-3 flex justify-between items-center">
              <h3 className="font-serif font-bold text-[#C6A56B] text-base uppercase tracking-wider">Nossa Frota Vintage Disponível</h3>
              <span className="text-xs bg-brand-charcoal text-white rounded-full px-3 py-1 font-mono font-bold">
                {supplier.catalogItems?.length || 0} modelos
              </span>
            </div>

            <div className="grid grid-cols-1 gap-8">
              {supplier.catalogItems && supplier.catalogItems.length > 0 ? (
                supplier.catalogItems.map((item) => {
                  const pIndex = photoIndexes[item.id || ""] ?? 0;
                  const itemPhotos = item.photos && item.photos.length > 0 ? item.photos : [
                    "https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80",
                    "https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=600&q=80",
                    "https://images.unsplash.com/photo-1584345604476-8ec5e788cfa4?auto=format&fit=crop&w=600&q=80"
                  ];
                  
                  const selDates = selectedDates[item.id || ""] || [];

                  return (
                    <div 
                      key={item.id} 
                      className="bg-white rounded-3xl border border-neutral-200/50 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 hover:shadow-md transition-shadow"
                    >
                      <div className="lg:col-span-5 space-y-3">
                        <div className="relative aspect-[4/3] w-full bg-neutral-100 rounded-2xl overflow-hidden border border-neutral-100">
                          <img 
                            src={itemPhotos[pIndex]} 
                            alt={item.name} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />

                          {itemPhotos.length > 1 && (
                            <>
                              <button 
                                onClick={() => handlePrevPhoto(item.id || "", itemPhotos.length)}
                                className="absolute left-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-brand-charcoal border-none cursor-pointer shadow-sm transition-transform active:scale-90"
                              >
                                <ChevronLeft className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => handleNextPhoto(item.id || "", itemPhotos.length)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-white/80 hover:bg-white flex items-center justify-center text-brand-charcoal border-none cursor-pointer shadow-sm transition-transform active:scale-90"
                              >
                                <ChevronRight className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          <div className="absolute bottom-3 right-3 bg-brand-charcoal/85 text-white/90 text-[10px] font-mono px-2 py-1 rounded-sm">
                            {pIndex + 1} / {itemPhotos.length} fotos
                          </div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                          {itemPhotos.slice(0, 3).map((ph, idx) => (
                            <button
                              key={idx}
                              onClick={() => setPhotoIndexes(prev => ({ ...prev, [item.id || ""]: idx }))}
                              className={`aspect-[4/3] w-full rounded-lg overflow-hidden border transition-all cursor-pointer ${
                                pIndex === idx ? "border-brand-gold ring-1 ring-brand-gold/60" : "border-neutral-200/50 hover:opacity-80"
                              }`}
                            >
                              <img src={ph} alt="" className="w-full h-full object-cover" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="lg:col-span-7 flex flex-col justify-between space-y-4">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h4 className="font-serif font-black text-brand-charcoal text-base">
                              {item.name} <span className="text-brand-gold">({item.year})</span>
                            </h4>
                            <div className="text-right">
                              <span className="text-neutral-400 text-[10px] uppercase font-bold block">Preço Base</span>
                              <span className="font-extrabold text-brand-charcoal text-sm font-mono">{item.price}</span>
                            </div>
                          </div>

                          <div className="flex gap-2.5">
                            <span className="text-[10px] font-bold text-neutral-400 bg-neutral-100 px-2.5 py-0.5 rounded-md uppercase font-mono tracking-tight shrink-0">
                              Ano: {item.year}
                            </span>
                            <span className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-md tracking-tight ${
                              item.immediateAvailable 
                                ? "bg-brand-teal/10 text-brand-teal border border-brand-teal/20" 
                                : "bg-neutral-100 text-neutral-450"
                            }`}>
                              {item.immediateAvailable ? "Aberto para SOS Imediato" : "Apenas sob Agendamento"}
                            </span>
                          </div>

                          <p className="text-xs text-neutral-500 leading-normal font-semibold">
                            {item.description || "Veículo clássico original premium, em excelente estado físico com estofamentos de época impecáveis."}
                          </p>
                        </div>

                        <div className="border border-neutral-100 rounded-2xl p-4 bg-brand-cream/35 space-y-3">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <span className="text-[10px] font-extrabold text-neutral-400 uppercase tracking-wider flex items-center gap-1">
                              <CalendarIcon className="w-3.5 h-3.5 text-brand-gold shrink-0" />
                              <span>Agenda: {monthNames[currentMonth]} {currentYear}</span>
                            </span>
                            
                            <div className="flex items-center gap-1 select-none">
                              <button
                                type="button"
                                onClick={() => setCurrentMonth(prev => prev > 0 ? prev - 1 : 11)}
                                className="w-6 h-6 rounded border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center cursor-pointer transition-colors"
                                title="Mês Anterior"
                              >
                                <ChevronLeft className="w-3.5 h-3.5 text-neutral-500" />
                              </button>
                              
                              <select
                                value={currentMonth}
                                onChange={(e) => setCurrentMonth(Number(e.target.value))}
                                className="p-0.5 px-1.5 border border-neutral-200 bg-white rounded text-[10px] font-extrabold text-[#4B4B4B] outline-none cursor-pointer"
                              >
                                {monthNames.map((m, idx) => (
                                  <option key={idx} value={idx}>{m}</option>
                                ))}
                              </select>

                              <button
                                type="button"
                                onClick={() => setCurrentMonth(prev => prev < 11 ? prev + 1 : 0)}
                                className="w-6 h-6 rounded border border-neutral-200 bg-white hover:bg-neutral-50 flex items-center justify-center cursor-pointer transition-colors"
                                title="Próximo Mês"
                              >
                                <ChevronRight className="w-3.5 h-3.5 text-neutral-500" />
                              </button>
                            </div>
                          </div>

                          <div className="grid grid-cols-7 gap-1 text-[10px] text-center font-bold font-sans">
                            {["Se", "Te", "Qu", "Qu", "Se", "Sá", "Do"].map((d, i) => (
                              <span key={i} className="text-neutral-400 py-0.5 font-bold uppercase text-[9px]">{d}</span>
                            ))}

                            {Array.from({ length: getStartDayOffset() }).map((_, i) => (
                              <div key={`offset-${i}`} className="w-full aspect-square" />
                            ))}

                            {Array.from({ length: getDaysInCurrentMonth() }, (_, i) => i + 1).map((day) => {
                              const monthStr = (currentMonth + 1).toString().padStart(2, "0");
                              const dStr = `2026-${monthStr}-${day.toString().padStart(2, "0")}`;
                              const isBooked = item.reservedDates ? item.reservedDates.includes(dStr) : false;
                              const isSelected = selDates.includes(dStr);

                              return (
                                <button
                                  key={day}
                                  type="button"
                                  onClick={() => handleDateSelect(item.id || "", day, item.reservedDates || [])}
                                  className={`p-1 rounded-lg border-none cursor-pointer flex items-center justify-center font-semibold transition-all aspect-square ${
                                    isBooked 
                                      ? "bg-rose-100 text-rose-700/80 hover:bg-rose-200/60 font-black line-through" 
                                      : isSelected
                                        ? "bg-brand-teal text-white shadow-xs font-black scale-105"
                                        : "bg-white hover:bg-neutral-100 text-[#4B4B4B]"
                                  }`}
                                  title={isBooked ? "Já alugado / indisponível" : "Disponível para agenda"}
                                >
                                  {day}
                                </button>
                              );
                            })}
                          </div>

                          <div className="pt-2 border-t border-neutral-100/60 flex items-center justify-between">
                            <div className="text-[10px]">
                              {selDates.length > 0 ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-bold">Dias selecionados ({selDates.length}):</span>
                                  <span className="bg-emerald-50 text-emerald-700 font-extrabold px-2 py-0.5 rounded-md uppercase text-[8px] border border-emerald-100">
                                    {selDates.map(d => d.split("-")[2]).join(", ")} de {monthNames[currentMonth]}
                                  </span>
                                </div>
                              ) : (
                                <span className="text-neutral-400 italic">Toque nos dias no calendário para selecioná-los...</span>
                              )}
                            </div>

                            {selDates.length > 0 && (
                              <button
                                onClick={() => {
                                  if (onStartChat) {
                                    onStartChat(supplier.contactEmail, item, selDates);
                                  }
                                }}
                                className="bg-brand-teal text-white text-[9px] font-black uppercase px-2.5 py-2 rounded-md hover:bg-[#158C91] shrink-0 border-none cursor-pointer shadow-sm transition-transform active:scale-95"
                              >
                                Alugar / Negociar ➜
                              </button>
                            )}
                          </div>

                        </div>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-neutral-400 italic pt-2">Nenhum veículo cadastrado no momento.</p>
              )}
            </div>
          </section>

          <section className="space-y-6">
            <div className="border-b border-[#C6A56B]/20 pb-3 flex justify-between items-center">
              <h3 className="font-serif font-bold text-[#C6A56B] text-base uppercase tracking-wider">Avaliações das Nossas Cerimônias</h3>
              <button
                type="button"
                onClick={() => {
                  if (!session || !session.userType) {
                    alert("Você precisa estar logado para escrever uma avaliação.");
                  } else {
                    setShowReviewForm(!showReviewForm);
                  }
                }}
                className="text-xs font-bold text-brand-teal hover:underline bg-transparent border-none cursor-pointer uppercase flex items-center gap-1"
              >
                {showReviewForm ? "Ocultar Formulário" : "Escrever Avaliação"}
              </button>
            </div>

            {showReviewForm && (
              <motion.form 
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                onSubmit={handleReviewSubmit}
                className="bg-white p-5 rounded-2xl border border-neutral-200/50 space-y-4 text-xs"
              >
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="font-bold text-neutral-500 uppercase text-[9px] block">Seus Nomes (Noivos / Contratantes)</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="Ex: Clarice & Henrique"
                      value={newAuthor}
                      onChange={(e) => setNewAuthor(e.target.value)}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="font-bold text-neutral-500 uppercase text-[9px] block">Nome do Evento / Espaço</label>
                    <input 
                      type="text" 
                      required 
                      placeholder="Ex: Casamento Espaço das Américas"
                      value={newCompany}
                      onChange={(e) => setNewCompany(e.target.value)}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 items-center">
                  <div className="space-y-1">
                    <label className="font-bold text-neutral-500 uppercase text-[9px] block">Nota da Experiência</label>
                    <select 
                      value={newRating} 
                      onChange={(e) => setNewRating(Number(e.target.value))}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-bold font-sans"
                    >
                      <option value="5">5 Estrelas (Excelente)</option>
                      <option value="4">4 Estrelas (Muito Bom)</option>
                      <option value="3">3 Estrelas (Médio)</option>
                      <option value="2">2 Estrelas (Ruim)</option>
                      <option value="1">1 Estrela (Péssimo)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="font-bold text-neutral-500 uppercase text-[9px] block">Depoimento da Experiência Comercial</label>
                  <textarea 
                    rows={3} 
                    required 
                    placeholder="Deixe seu agradecimento pelo carinho do motorista, pontualidade, ou conservação..."
                    value={newComment}
                    onChange={(e) => setNewComment(e.target.value)}
                    className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none"
                  />
                </div>

                <button 
                  type="submit"
                  className="w-full py-3 bg-brand-charcoal hover:bg-neutral-900 text-white font-extrabold uppercase rounded-full text-[10px] tracking-wider transition-all cursor-pointer border-none"
                >
                  Enviar Avaliação no Mural
                </button>
              </motion.form>
            )}

            <div className="space-y-4">
              {supplier.reviews && supplier.reviews.length > 0 ? (
                supplier.reviews.map((rev) => (
                  <div key={rev.id} className="bg-white p-5 rounded-2xl border border-neutral-200/50 text-xs">
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-[#4B4B4B]">{rev.author}</h4>
                        <p className="text-[10px] text-neutral-400 font-semibold mt-0.5">{rev.company} • {rev.date}</p>
                      </div>
                      <div className="flex text-amber-500">
                        {Array.from({ length: rev.rating }).map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-brand-gold text-brand-gold" />
                        ))}
                      </div>
                    </div>
                    <p className="text-[#4B4B4B] italic leading-relaxed mt-2.5">
                      "{rev.comment}"
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-neutral-400 italic">Esta garagem ainda não possui avaliações.</p>
              )}
            </div>
          </section>

        </div>

        <div className="px-6 py-4 bg-neutral-100 border-t border-[#C6A56B]/10 text-[10px] text-neutral-400 font-bold uppercase tracking-wider text-center">
          VINTAGO SEGURANÇA E PONTUALIDADE BRASIL CERIMÔNIAS
        </div>

      </motion.div>
    </div>
  );
}
