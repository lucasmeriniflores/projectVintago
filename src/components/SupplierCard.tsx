import { Supplier } from "../types";
import { Star, MapPin, Clock, CheckCircle, Shield } from "lucide-react";

interface SupplierCardProps {
  key?: string;
  supplier: Supplier;
  onClick: () => void;
}

export function SupplierCard({ supplier, onClick }: SupplierCardProps) {
  const mainPhoto = supplier.catalogItems?.[0]?.photos?.[0] || 
    "https://images.unsplash.com/photo-1519074069444-1ba4e6663104?auto=format&fit=crop&w=600&q=80";

  return (
    <div 
      onClick={onClick}
      className="group relative cursor-pointer overflow-hidden rounded-[32px] border border-neutral-200/60 bg-white p-5 flex flex-col justify-between hover:shadow-[0_20px_50px_rgba(198,165,107,0.1)] transition-all duration-300 hover:-translate-y-1.5 focus-within:ring-2 focus-within:ring-brand-teal/40"
    >
      <div className="space-y-4">
        <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-neutral-100 border border-neutral-100">
          <img 
            src={mainPhoto} 
            alt={supplier.name} 
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            referrerPolicy="no-referrer"
          />
          {supplier.fastDelivery && (
            <div className="absolute top-3 left-3 bg-brand-teal text-white text-[10px] font-extrabold uppercase tracking-widest px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1.5 animate-pulse">
              <Clock className="w-3 h-3 text-white" />
              <span>SOCORRO SOS IMEDIATO</span>
            </div>
          )}
          {supplier.verified && (
            <div className="absolute top-3 right-3 bg-brand-charcoal/80 text-brand-gold text-[10px] font-extrabold uppercase tracking-widest px-2.5 py-1.5 rounded-full backdrop-blur-md flex items-center gap-1">
              <Shield className="w-3 h-3 text-brand-gold" />
              <span>VERIFICADO</span>
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-start justify-between gap-2">
            <h3 className="font-serif font-semibold text-lg text-brand-charcoal group-hover:text-brand-teal transition-colors tracking-tight line-clamp-1 leading-snug">
              {supplier.name}
            </h3>
            <div className="flex items-center gap-1 shrink-0 bg-brand-cream px-2 py-0.5 rounded-lg text-brand-charcoal text-xs font-bold border border-[#C6A56B]/20">
              <Star className="w-3.5 h-3.5 fill-brand-gold text-brand-gold shrink-0" />
              <span>{supplier.rating.toFixed(1)}</span>
            </div>
          </div>

          <p className="text-xs text-neutral-500 line-clamp-2 leading-relaxed">
            {supplier.description}
          </p>
        </div>
      </div>

      <div className="mt-5 pt-4 border-t border-neutral-100/80 flex flex-col gap-2.5">
        <div className="flex items-center justify-between text-xs text-neutral-500 font-semibold">
          <span className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-brand-gold shrink-0" />
            <span className="truncate max-w-[140px]">{supplier.location}</span>
          </span>
          <span className="text-neutral-450">{supplier.reviewsCount} Avaliação{supplier.reviewsCount !== 1 ? 's' : ''}</span>
        </div>

        <div className="flex items-center justify-between mt-1">
          <div className="text-[11px] font-bold text-neutral-400 uppercase tracking-tight">
            Frota: <span className="text-brand-charcoal bg-neutral-100 px-2 py-0.5 rounded-md font-extrabold">{supplier.catalogItems?.length || 0} Veículo(s)</span>
          </div>

          <span className="text-xs font-extrabold text-brand-teal group-hover:underline flex items-center gap-1 uppercase tracking-wider">
            <span>Ver Garagem</span>
            <span>→</span>
          </span>
        </div>
      </div>
    </div>
  );
}
