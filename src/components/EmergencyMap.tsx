import React, { useState } from "react";
import { MapPin, Navigation, Compass, Plus, Minus, AlertTriangle, Info } from "lucide-react";
import { EmergencyRequest } from "../types";

interface EmergencyMapProps {
  registeredArea: string; 
  emergencyRequests: EmergencyRequest[];
  selectedRequestId: string | null;
  onSelectRequest: (id: string) => void;
}

const MAP_BOUNDS = {
  latMin: -27.8000,
  latMax: -26.1500,
  lngMin: -49.0000,
  lngMax: -48.4000
};

export function EmergencyMap({ registeredArea, emergencyRequests, selectedRequestId, onSelectRequest }: EmergencyMapProps) {

  const [zoomLevel, setZoomLevel] = useState(13);
  

  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0 });


  const [hoveredRequestId, setHoveredRequestId] = useState<string | null>(null);

  const getCoordinates = (lat: number, lng: number) => {
    const x = ((lng - MAP_BOUNDS.lngMin) / (MAP_BOUNDS.lngMax - MAP_BOUNDS.lngMin)) * 100;
    const y = ((MAP_BOUNDS.latMax - lat) / (MAP_BOUNDS.latMax - MAP_BOUNDS.latMin)) * 100;
    return { x, y };
  };

  const majorNeighborhoods = [
    { name: "Joinville", lat: -26.3015, lng: -48.8434 },
    { name: "Araquari", lat: -26.3708, lng: -48.7183 },
    { name: "Florianópolis", lat: -27.5969, lng: -48.5495 },
    { name: "Jurerê", lat: -27.4392, lng: -48.4988 },
    { name: "Lagoa", lat: -27.5852, lng: -48.4651 }
  ];


  const handleMouseDown = (e: React.MouseEvent) => {
    if (e.button !== 0) return; 
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y
    });
  };

  const handleMouseUpOrLeave = () => {
    setIsDragging(false);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    setIsDragging(true);
    const touch = e.touches[0];
    setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!isDragging) return;
    const touch = e.touches[0];
    setPan({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y
    });
  };

  const resetPan = () => {
    setPan({ x: 0, y: 0 });
    setZoomLevel(13);
  };

  return (
    <div className="relative w-full h-[410px] bg-[#F5F2EC] rounded-3xl overflow-hidden border border-[#C6A56B]/30 shadow-inner flex flex-col justify-between">

      <div className="absolute top-4 left-4 z-10 p-3 bg-white/80 backdrop-blur-md rounded-2xl border border-neutral-100 flex items-center gap-3.5 shadow-sm text-xs font-semibold">
        <Navigation 
          className="w-4 h-4 text-brand-teal fill-brand-teal/10 rotate-45 animate-pulse cursor-pointer"
          title="Recentralizar Mapa"
          onClick={resetPan}
        />
        <div className="cursor-pointer" onClick={resetPan}>
          <span className="text-[10px] text-neutral-400 font-bold uppercase block leading-none">GPS INTERATIVO</span>
          <span className="text-zinc-800 font-extrabold mt-0.5 font-sans">CLIQUE E ARRASTE O MAPA</span>
        </div>
      </div>

      <div className="absolute bottom-4 right-4 z-10 flex flex-col gap-1.5 google-controls">
        <button 
          onClick={() => setZoomLevel(prev => Math.min(prev + 1, 16))}
          className="w-9 h-9 rounded-xl bg-white hover:bg-neutral-100 text-neutral-700 flex items-center justify-center border border-neutral-200/50 shadow-sm font-bold font-sans cursor-pointer active:scale-95 transition-transform"
          title="Zoom In"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button 
          onClick={() => setZoomLevel(prev => Math.max(prev - 1, 10))}
          className="w-9 h-9 rounded-xl bg-white hover:bg-neutral-100 text-neutral-700 flex items-center justify-center border border-neutral-200/50 shadow-sm font-bold font-sans cursor-pointer active:scale-95 transition-transform"
          title="Zoom Out"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button 
          onClick={resetPan}
          className="w-9 h-9 rounded-xl bg-brand-charcoal text-white hover:bg-neutral-800 flex items-center justify-center border-none shadow-sm text-[10px] font-bold font-sans cursor-pointer active:scale-95 transition-transform"
          title="Centralizar"
        >
          <Compass className="w-4 h-4 text-brand-gold" />
        </button>
      </div>


      <div className="absolute bottom-4 left-4 z-10 p-2 px-3.5 bg-brand-charcoal/90 text-[#C6A56B] rounded-full text-[9px] font-bold uppercase tracking-wider flex items-center gap-2 shadow-sm pointer-events-none">
        <Info className="w-3.5 h-3.5 text-brand-gold" />
        <span>Arraste com o mouse para navegar do seu jeito!</span>
      </div>

      <div 
        className="w-full h-full relative overflow-hidden select-none cursor-grab active:cursor-grabbing"
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUpOrLeave}
        onMouseLeave={handleMouseUpOrLeave}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleMouseUpOrLeave}
      >
        

        <div 
          className="absolute inset-0 w-full h-full"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${1 + (zoomLevel - 13) * 0.15})`,
            transformOrigin: "center"
          }}
        >
   
          <svg className="absolute inset-0 w-full h-full text-brand-charcoal/5">
            <defs>
              <pattern id="road-grid-pattern" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M 40 0 L 0 0 0 40" fill="none" stroke="currentColor" strokeWidth="0.8" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="none" />
  
            <line x1="10%" y1="20%" x2="90%" y2="80%" stroke="#C6A56B" strokeWidth="1.5" strokeOpacity="0.15" />
            <line x1="20%" y1="90%" x2="80%" y2="10%" stroke="#C6A56B" strokeWidth="1.5" strokeOpacity="0.15" />
            <line x1="50%" y1="0%" x2="50%" y2="100%" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.1" />
            <line x1="0%" y1="50%" x2="100%" y2="50%" stroke="currentColor" strokeWidth="1.5" strokeOpacity="0.1" />

            <path 
              d="M 10,120 Q 300,150 500,280 T 800,400" 
              fill="none" 
              stroke="#1CA4A9" 
              strokeWidth="3.5" 
              strokeOpacity="0.08" 
            />
          </svg>

          <div className="absolute inset-0 overflow-hidden pointer-events-none">
            {majorNeighborhoods.map((n, idx) => {
              const { x, y } = getCoordinates(n.lat, n.lng);
              return (
                <span
                  key={idx}
                  className="absolute text-[9px] font-mono font-black text-brand-charcoal/35 uppercase select-none tracking-widest transition-all"
                  style={{
                    left: `${x}%`,
                    top: `${y}%`,
                    transform: "translate(-50%, -50%)"
                  }}
                >
                  {n.name}
                </span>
              );
            })}
          </div>

          {emergencyRequests.map((req) => {
            const { x, y } = getCoordinates(req.lat, req.lng);
            const isSelected = selectedRequestId === req.id;
            const isHovered = hoveredRequestId === req.id;

            return (
              <div
                key={req.id}
                className="absolute cursor-pointer transition-all active:scale-90"
                style={{
                  left: `${x}%`,
                  top: `${y}%`,
                  transform: "translate(-50%, -50%)",
                  zIndex: isSelected ? 30 : 20
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectRequest(req.id);
                }}
                onMouseEnter={() => setHoveredRequestId(req.id)}
                onMouseLeave={() => setHoveredRequestId(null)}
              >
                <span className="absolute inset-0 w-8 h-8 -left-2 -top-2 rounded-full border-2 border-brand-red/60 animate-ping" />
                
                <div 
                  className={`w-5 h-5 rounded-full flex items-center justify-center transition-all shadow-md ${
                    isSelected 
                      ? "bg-brand-red text-white scale-125 border-2 border-white ring-4 ring-brand-red/30" 
                      : "bg-brand-red text-white hover:scale-110"
                  }`}
                >
                  <span className="text-[9px] font-black font-sans leading-none">!</span>
                </div>
                {(isHovered || isSelected) && (
                  <div 
                    className="absolute bottom-6 left-1/2 -translate-x-1/2 bg-brand-charcoal text-white p-3.5 rounded-2xl border border-[#C6A56B]/30 shadow-xl w-52 text-[10px] space-y-1.5 pointer-events-none"
                    style={{ zIndex: 100 }}
                  >
                    <p className="font-extrabold text-[#C6A56B] leading-none uppercase tracking-wider">{req.categoryName}</p>
                    <p className="font-black text-white leading-tight font-serif">{req.companyName}</p>
                    <p className="text-zinc-300 font-medium leading-relaxed italic">"{req.itemDescription}"</p>
                    <p className="text-[9px] text-[#1CA4A9] font-bold border-t border-zinc-700/60 pt-1.5 uppercase tracking-wide flex items-center gap-0.5 mt-1">
                      <MapPin className="w-2.5 h-2.5" />
                      <span>{req.address}</span>
                    </p>
                  </div>
                )}
              </div>
            );
          })}

        </div>
      </div>
    </div>
  );
}
