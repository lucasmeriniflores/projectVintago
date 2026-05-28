import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { X, CreditCard, Shield, Truck, AlertCircle, CheckCircle2, Loader2, Info } from "lucide-react";
import { CatalogItem, Supplier, UserSession } from "../types";
import { dbRepo } from "../lib/dbRepo";

interface PaymentModalProps {
  item: CatalogItem;
  dates: string[];
  supplier: Supplier;
  session: UserSession;
  onClose: () => void;
  onPaymentSuccess: () => void;
}

export function PaymentModal({ item, dates, supplier, session, onClose, onPaymentSuccess }: PaymentModalProps) {
  const [step, setStep] = useState<"checkout" | "processing" | "success">("checkout");
  const [savedCards, setSavedCards] = useState<any[]>([]);
  const [selectedCardId, setSelectedCardId] = useState<string>("");
  
  const [cardHolder, setCardHolder] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [saveCard, setSaveCard] = useState(true);
  const [formError, setFormError] = useState("");

  const currentUserEmail = session.userType === "cliente" 
    ? session.clienteData?.email 
    : session.fornecedorData?.email;

  const isUrgent = dates.some(dateStr => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sevenDaysInMs = 7 * 24 * 60 * 60 * 1000;
    
    const parts = dateStr.split("-");
    if (parts.length !== 3) return false;
    const yr = parseInt(parts[0], 10);
    const mo = parseInt(parts[1], 10) - 1;
    const dy = parseInt(parts[2], 10);
    const bookingDate = new Date(yr, mo, dy);
    bookingDate.setHours(0, 0, 0, 0);

    const diffTime = bookingDate.getTime() - today.getTime();
    return diffTime >= 0 && diffTime < sevenDaysInMs;
  });

  const feeRate = isUrgent ? 0.12 : 0.08;

  const parsePrice = (priceStr: string): number => {
    const clean = priceStr.replace(/[^\d]/g, ""); 
    return parseFloat(clean) || 0;
  };

  const dailyPrice = parsePrice(item.price);
  const basePriceTotal = dailyPrice * dates.length;
  const freightPrice = 180.00;
  const siteFee = Math.round(basePriceTotal * feeRate);
  const totalPrice = basePriceTotal + freightPrice + siteFee;

  useEffect(() => {
    if (!currentUserEmail) return;
    dbRepo.getPaymentMethods(currentUserEmail).then(cards => {
      setSavedCards(cards);
      if (cards.length > 0) {
        setSelectedCardId(cards[0].id);
      }
    });
  }, [currentUserEmail]);

  const formatCardNumber = (value: string) => {
    const v = value.replace(/\s+/g, "").replace(/[^0-9]/gi, "");
    const matches = v.match(/\d{4,16}/g);
    const match = (matches && matches[0]) || "";
    const parts = [];

    for (let i = 0, len = match.length; i < len; i += 4) {
      parts.push(match.substring(i, i + 4));
    }

    if (parts.length > 0) {
      return parts.join(" ");
    } else {
      return v;
    }
  };

  const formatExpiry = (value: string) => {
    const clean = value.replace(/[^0-9]/g, "");
    if (clean.length >= 2) {
      return `${clean.substring(0, 2)}/${clean.substring(2, 4)}`;
    }
    return clean;
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUserEmail) return;

    let activeCardId = selectedCardId;

    if (selectedCardId === "new" || savedCards.length === 0) {
      if (!cardHolder.trim() || cardNumber.length < 15 || cardExpiry.length < 5 || cardCvv.length < 3) {
        setFormError("Por favor, preencha todos os campos do cartão de crédito corretamente.");
        return;
      }
      setFormError("");
      
      const newCardId = `card-${Date.now()}`;
      const maskedNum = `**** **** **** ${cardNumber.slice(-4)}`;
      const cardBrand = cardNumber.startsWith("4") ? "Visa" : cardNumber.startsWith("5") ? "Mastercard" : "Cartão";

      const cardPayload = {
        id: newCardId,
        user_email: currentUserEmail,
        card_holder: cardHolder,
        card_number_masked: maskedNum,
        expiration_date: cardExpiry,
        brand: cardBrand
      };

      if (saveCard) {
        await dbRepo.savePaymentMethod(currentUserEmail, cardPayload);
      }
      activeCardId = newCardId;
    }

    setStep("processing");

    setTimeout(async () => {
      try {
        const reservationId = `res-${Date.now()}`;
        
        const reservationPayload = {
          id: reservationId,
          client_email: currentUserEmail,
          supplier_id: supplier.id,
          item_id: item.id || "",
          reserved_dates: dates,
          base_price: basePriceTotal,
          freight_price: freightPrice,
          site_fee: siteFee,
          total_price: totalPrice,
          payment_method_id: activeCardId,
          status: "pago"
        };

        await dbRepo.saveReservation(reservationPayload);

        const updatedReservedDates = [...(item.reservedDates || []), ...dates];
        const updatedCatalog = supplier.catalogItems.map(c => 
          c.id === item.id ? { ...c, reservedDates: updatedReservedDates } : c
        );
        const updatedSupplier = { ...supplier, catalogItems: updatedCatalog };
        
        await dbRepo.saveSupplier(updatedSupplier);

        const datesStr = dates.map(d => d.split("-")[2]).join(", ");
        const cardUsed = selectedCardId !== "new" && savedCards.length > 0
          ? savedCards.find(c => c.id === selectedCardId)?.card_number_masked || "Cartão Salvo"
          : `Cartão final ${cardNumber.slice(-4)}`;

        const systemMessage = {
          id: `msg-system-${Date.now()}`,
          sender_email: currentUserEmail,
          receiver_email: supplier.contactEmail,
          message: `🎉 RESERVA CONFIRMADA E PAGA!\nAluguel do veículo ${item.name} nos dias ${datesStr}.\nForma de Pagamento: Crédito (${cardUsed}).\nTotal Pago: R$ ${totalPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}.\nCódigo da Transação: VTG-${reservationId.slice(-6).toUpperCase()}`,
          item_id: item.id,
          selected_dates: dates,
          created_at: new Date().toISOString()
        };

        await dbRepo.sendChatMessage(systemMessage);

        setStep("success");
      } catch (err) {
        console.error(err);
        setStep("checkout");
        setFormError("Erro ao processar transação no banco de dados.");
      }
    }, 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={step === "checkout" ? onClose : undefined}
        className="absolute inset-0 bg-[#4B4B4B]/40 backdrop-blur-md"
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 20 }}
        className="relative w-full max-w-xl bg-brand-cream text-brand-charcoal rounded-[36px] overflow-hidden shadow-2xl border border-neutral-200/50 flex flex-col justify-between max-h-[90vh]"
      >
        <div className="sticky top-0 bg-brand-cream/95 backdrop-blur-md z-20 px-6 py-5 border-b border-[#C6A56B]/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-brand-gold" />
            <h3 className="font-serif font-black text-sm uppercase tracking-wider text-brand-charcoal leading-none">
              Checkout & Aluguel Seguro
            </h3>
          </div>
          {step === "checkout" && (
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-brand-charcoal/10 hover:bg-brand-charcoal hover:text-white flex items-center justify-center border-none cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 overflow-y-auto space-y-6 flex-grow text-xs font-semibold leading-relaxed">
          {step === "checkout" && (
            <>
              <div className="bg-white p-5 rounded-2xl border border-neutral-200/50 space-y-3">
                <h4 className="text-[10px] font-black text-neutral-450 uppercase tracking-wider">
                  Resumo do Veículo Clássico
                </h4>
                <div className="flex items-center justify-between">
                  <div>
                    <h5 className="font-serif font-black text-sm text-[#4B4B4B]">{item.name}</h5>
                    <p className="text-[10px] text-neutral-400 font-bold uppercase mt-0.5">
                      Garagem: {supplier.name} • {supplier.location}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-400 uppercase font-bold block">Diária Base</span>
                    <span className="font-extrabold text-brand-charcoal font-mono">{item.price}</span>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-neutral-100 flex items-center gap-2">
                  <span className="text-[10px] font-bold text-neutral-400 bg-neutral-100 px-2 py-0.5 rounded uppercase font-mono">
                    Período
                  </span>
                  <span className="text-neutral-600 font-sans">
                    {dates.length} dia(s): {dates.map(d => d.split("-")[2]).join(", ")}
                  </span>
                </div>
              </div>
              <div className="bg-[#F5F2EC]/40 p-5 rounded-2xl border border-[#C6A56B]/20 space-y-2">
                <div className="flex justify-between text-neutral-500">
                  <span>Preço Base ({dates.length}x diárias):</span>
                  <span className="font-mono text-brand-charcoal">
                    R$ {basePriceTotal.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-500 items-center">
                  <span className="flex items-center gap-1">
                    Frete de Despacho e Recolhimento:
                    <Truck className="w-3.5 h-3.5 text-brand-teal" title="Entrega e coleta agendadas" />
                  </span>
                  <span className="font-mono text-brand-charcoal">
                    R$ {freightPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-neutral-550">
                  <span>Taxa de Manutenção do Hub ({isUrgent ? "12%" : "8%"}):</span>
                  <span className="font-mono text-brand-charcoal">
                    R$ {siteFee.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="pt-2.5 border-t border-dashed border-[#C6A56B]/40 flex justify-between text-sm font-black text-brand-charcoal">
                  <span>Valor Total Final:</span>
                  <span className="font-mono text-brand-teal">
                    R$ {totalPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <div className="p-3.5 bg-amber-50 border border-amber-200/50 text-amber-800 rounded-2xl flex gap-3 text-[10px]">
                <Info className="w-4 h-4 shrink-0 text-amber-700" />
                <p className="font-medium leading-normal">
                  <b>Simulação do Mercado Pago</b>: Esta tela simula a integração transacional. No ambiente de produção, este formulário será conectado à API de Pagamentos do Mercado Pago (com SDK ou Checkout Pro), garantindo repasses seguros aos colecionadores.
                </p>
              </div>

              <form onSubmit={handlePaymentSubmit} className="space-y-4">
                <div className="space-y-2">
                  <h4 className="text-[10px] font-black text-neutral-450 uppercase tracking-wider block">
                    💳 Forma de Pagamento
                  </h4>

                  {savedCards.length > 0 && (
                    <div className="space-y-2">
                      <label className="font-bold text-neutral-400 uppercase text-[9px] block">Selecionar Cartão Salvo</label>
                      <select
                        value={selectedCardId}
                        onChange={(e) => setSelectedCardId(e.target.value)}
                        className="w-full p-3 bg-white border border-neutral-200 rounded-xl outline-none font-bold text-xs"
                      >
                        {savedCards.map(card => (
                          <option key={card.id} value={card.id}>
                            {card.brand} final {card.card_number_masked.slice(-4)} ({card.card_holder})
                          </option>
                        ))}
                        <option value="new">Cadastrar novo cartão...</option>
                      </select>
                    </div>
                  )}

                  {(savedCards.length === 0 || selectedCardId === "new") && (
                    <div className="p-5 bg-white rounded-2xl border border-neutral-200/50 space-y-3.5">
                      <span className="text-[9px] font-black text-neutral-400 uppercase tracking-wider block">
                        Cadastrar Novo Cartão de Crédito
                      </span>

                      {formError && (
                        <p className="text-brand-red bg-rose-50 p-2 rounded-lg border border-rose-100 font-extrabold text-[10px]">
                          {formError}
                        </p>
                      )}

                      <div className="space-y-1">
                        <label className="font-bold text-neutral-400 uppercase text-[9px] block">Nome Impresso no Cartão</label>
                        <input
                          type="text"
                          required
                          placeholder="EX: CLARICE H ALBUQUERQUE"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                          className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs uppercase"
                        />
                      </div>

                      <div className="space-y-1">
                        <label className="font-bold text-neutral-400 uppercase text-[9px] block">Número do Cartão</label>
                        <input
                          type="text"
                          required
                          maxLength={19}
                          placeholder="0000 0000 0000 0000"
                          value={cardNumber}
                          onChange={(e) => setCardNumber(formatCardNumber(e.target.value))}
                          className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-mono"
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1">
                          <label className="font-bold text-neutral-400 uppercase text-[9px] block">Validade</label>
                          <input
                            type="text"
                            required
                            maxLength={5}
                            placeholder="MM/AA"
                            value={cardExpiry}
                            onChange={(e) => setCardExpiry(formatExpiry(e.target.value))}
                            className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-mono text-center"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="font-bold text-neutral-400 uppercase text-[9px] block">Código CVV</label>
                          <input
                            type="password"
                            required
                            maxLength={4}
                            placeholder="123"
                            value={cardCvv}
                            onChange={(e) => setCardCvv(e.target.value.replace(/\D/g, ""))}
                            className="w-full p-2.5 bg-neutral-50 border border-neutral-200 rounded-xl outline-none text-xs font-mono text-center"
                          />
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-1.5 select-none">
                        <input
                          type="checkbox"
                          id="save_card"
                          checked={saveCard}
                          onChange={(e) => setSaveCard(e.target.checked)}
                          className="w-4 h-4 accent-brand-teal cursor-pointer"
                        />
                        <label htmlFor="save_card" className="text-[10px] text-neutral-500 font-bold uppercase cursor-pointer">
                          Salvar dados deste cartão para alugues futuros
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="flex gap-3 pt-3">
                  <button
                    type="submit"
                    className="flex-grow py-4 bg-brand-teal hover:bg-[#158C91] text-white font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none shadow-md shadow-brand-teal/15 transition-transform active:scale-97 text-center"
                  >
                    Confirmar e Pagar R$ {totalPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-4 px-6 bg-neutral-200 hover:bg-neutral-350 text-[#4B4B4B] font-extrabold uppercase rounded-full text-[10px] tracking-wider cursor-pointer border-none"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </>
          )}

          {step === "processing" && (
            <div className="py-20 flex flex-col items-center justify-center text-center space-y-4">
              <Loader2 className="w-12 h-12 text-brand-teal animate-spin" />
              <div>
                <h4 className="font-serif font-black text-base text-brand-charcoal">Processando Pagamento...</h4>
                <p className="text-neutral-400 text-xs mt-1 font-semibold leading-relaxed">
                  Conectando de forma segura com o gateway do Mercado Pago.
                </p>
              </div>
            </div>
          )}

          {step === "success" && (
            <div className="py-12 flex flex-col items-center justify-center text-center space-y-6">
              <div className="w-16 h-16 bg-emerald-50 rounded-full flex items-center justify-center border-2 border-emerald-100 text-brand-teal animate-bounce">
                <CheckCircle2 className="w-10 h-10 text-emerald-600" />
              </div>
              <div className="space-y-2">
                <h4 className="font-serif font-black text-lg text-emerald-800 uppercase tracking-wide">
                  Pagamento Aprovado com Sucesso!
                </h4>
                <p className="text-neutral-500 text-xs font-semibold max-w-sm leading-relaxed">
                  O veículo clássico <b>{item.name}</b> foi reservado com sucesso para as datas solicitadas. A garagem correspondente foi notificada.
                </p>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-neutral-100 max-w-sm w-full text-left font-sans space-y-2">
                <div className="flex justify-between border-b pb-2 text-[10px] text-neutral-400 font-extrabold uppercase">
                  <span>Recibo de Locação</span>
                  <span>VINTAGO</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400 font-semibold">Veículo:</span>
                  <span className="font-extrabold text-[#4B4B4B]">{item.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400 font-semibold">Período reservado:</span>
                  <span className="font-extrabold text-[#4B4B4B]">{dates.length} dia(s)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-neutral-400 font-semibold">Valor Total Pago:</span>
                  <span className="font-black text-brand-teal">
                    R$ {totalPrice.toLocaleString("pt-BR", { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-[10px] pt-1.5 border-t">
                  <span className="text-neutral-400 font-bold">Código da Transação:</span>
                  <span className="font-mono font-black text-[#4B4B4B]">VTG-RES-{Date.now().toString().slice(-6)}</span>
                </div>
              </div>

              <button
                onClick={() => {
                  onPaymentSuccess();
                  onClose();
                }}
                className="w-full max-w-xs py-4 bg-brand-charcoal text-brand-cream hover:bg-neutral-800 font-extrabold uppercase rounded-full text-xs tracking-wider cursor-pointer border-none shadow-xs text-center"
              >
                Concluir e Voltar
              </button>
            </div>
          )}
        </div>
        <div className="px-6 py-4 bg-neutral-100 border-t border-[#C6A56B]/10 text-[9px] text-neutral-400 font-bold uppercase tracking-wider text-center flex items-center justify-center gap-1.5 leading-none">
          <Shield className="w-3.5 h-3.5 text-[#C6A56B]" />
          <span>Ambiente criptografado SSL e Homologado Mercado Pago Sandbox</span>
        </div>
      </motion.div>
    </div>
  );
}
