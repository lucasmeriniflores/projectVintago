import { X, Crop, Sparkles } from "lucide-react";

interface ImageCropperModalProps {
  imageSrc: string;
  onClose: () => void;
  onCropSave: (croppedBase64: string) => void;
}

export function ImageCropperModal({ imageSrc, onClose, onCropSave }: ImageCropperModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[#4B4B4B]/35 backdrop-blur-md" onClick={onClose} />

      <div className="relative w-full max-w-md bg-white rounded-[28px] p-6 shadow-2xl border border-neutral-100 z-10 space-y-5">
        <div className="flex justify-between items-center text-brand-charcoal">
          <div className="flex items-center gap-1.5">
            <Crop className="w-5 h-5 text-brand-teal" />
            <span className="font-extrabold text-sm tracking-tight">Recortar Logomarca</span>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-150 hover:bg-neutral-250 flex items-center justify-center border-none cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative aspect-square w-full rounded-2xl overflow-hidden border border-neutral-200/50 bg-[#F5F2EC] flex items-center justify-center">
          <img 
            src={imageSrc} 
            alt="Para recortar" 
            className="max-h-full max-w-full object-contain select-none" 
          />
          <div className="absolute inset-4 rounded-full border-2 border-brand-teal border-dashed pointer-events-none flex items-center justify-center bg-black/5">
            <span className="bg-brand-teal text-white font-extrabold font-sans text-[8px] uppercase py-1 px-2.5 rounded-full shadow-md">Área de enquadramento da logomarca</span>
          </div>
        </div>

        <div className="flex gap-2 text-xs font-bold">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-neutral-200 hover:bg-neutral-300 text-neutral-700 font-sans rounded-full border-none cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onCropSave(imageSrc)}
            className="flex-1 py-3 bg-brand-teal hover:bg-[#158C91] text-white rounded-full border-none cursor-pointer uppercase flex items-center justify-center gap-1.5"
          >
            <span>Salvar Recorte</span>
          </button>
        </div>
      </div>
    </div>
  );
}
