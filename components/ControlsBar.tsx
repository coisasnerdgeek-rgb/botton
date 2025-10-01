import React from 'react';
import { Icon } from './Icon';

interface ControlsBarProps {
  stageWidthCm: number;
  stageHeightCm: number;
  marginCm: number;
  safeMarginCm: number;
  circleDiameterCm: number;
  zoom: number;
  canUndo: boolean;
  canRedo: boolean;
  theme: 'light' | 'dark';
  showGuides: boolean;
  onStageWidthChange: (value: number) => void;
  onStageHeightChange: (value: number) => void;
  onMarginChange: (value: number) => void;
  onSafeMarginChange: (value: number) => void;
  onCircleDiameterChange: (value: number) => void;
  onZoomChange: (value: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onExportPNG: () => void;
  onExportPDF: () => void;
  onExportBatch: () => void;
  onShowHistory: () => void;
  onThemeChange: (theme: 'light' | 'dark') => void;
  onShowGuidesChange: (value: boolean) => void;
}

const ControlInput: React.FC<{label: string, value: number, onChange: (v: number) => void, unit: string, min?: number}> = ({label, value, onChange, unit, min = 0.1}) => (
    <div>
        <label className="block text-xs font-medium text-brand-subtle mb-1">{label}</label>
        <div className="relative">
            <input
                type="number" step="0.1" value={value}
                onChange={(e) => onChange(Math.max(min, parseFloat(e.target.value) || 0))}
                className="w-20 bg-brand-bg text-brand-text rounded-md p-2 pr-8 focus:ring-2 focus:ring-brand-accent focus:outline-none no-spinners"
            />
            <span className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-brand-subtle text-sm">{unit}</span>
        </div>
    </div>
  );

const DiameterPresetButton: React.FC<{label: string, size: number, currentSize: number, onClick: (size: number) => void }> = ({label, size, currentSize, onClick}) => (
    <button
        onClick={() => onClick(size)}
        className={`flex-1 text-center text-xs font-semibold py-1.5 px-2 rounded-md transition-colors ${
            currentSize === size
              ? 'bg-brand-accent text-white shadow'
              : 'bg-brand-muted/60 hover:bg-brand-muted text-brand-text'
          }`}
    >{label}</button>
);

const ActionButton: React.FC<{onClick: () => void, disabled?: boolean, title: string, icon: React.ComponentProps<typeof Icon>['icon'], children?: React.ReactNode, className?: string, isActive?: boolean}> = 
({onClick, disabled=false, title, icon, children, className="", isActive=false}) => (
    <button
        onClick={onClick}
        disabled={disabled}
        title={title}
        className={`h-10 px-3 flex items-center justify-center gap-2 font-bold rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            isActive 
            ? 'bg-brand-accent text-white shadow' 
            : `bg-brand-muted/80 hover:bg-brand-muted text-brand-text disabled:hover:bg-brand-muted/80`
        } ${className}`}
    >
        <Icon icon={icon} className="w-5 h-5"/>
        {children && <span className="hidden sm:inline text-sm">{children}</span>}
    </button>
);

export const ControlsBar: React.FC<ControlsBarProps> = (props) => {
    const { onStageWidthChange, onStageHeightChange, onThemeChange, theme, onShowGuidesChange, showGuides, ...rest } = props;

    const handlePresetClick = (w: number, h: number) => {
        const isCurrentlyLandscape = props.stageWidthCm > props.stageHeightCm;
        if (isCurrentlyLandscape) {
            onStageWidthChange(Math.max(w, h));
            onStageHeightChange(Math.min(w, h));
        } else {
            onStageWidthChange(Math.min(w, h));
            onStageHeightChange(Math.max(w, h));
        }
    };
    
    const handleOrientationChange = (orientation: 'portrait' | 'landscape') => {
        const w = props.stageWidthCm;
        const h = props.stageHeightCm;
        
        const larger = Math.max(w, h);
        const smaller = Math.min(w, h);
    
        if (orientation === 'landscape' && w < h) {
            onStageWidthChange(larger);
            onStageHeightChange(smaller);
        } else if (orientation === 'portrait' && w > h) {
            onStageWidthChange(smaller);
            onStageHeightChange(larger);
        }
    };

    const isA4 = (props.stageWidthCm === 29.7 && props.stageHeightCm === 21.0) || (props.stageWidthCm === 21.0 && props.stageHeightCm === 29.7);
    const isA5 = (props.stageWidthCm === 21.0 && props.stageHeightCm === 14.8) || (props.stageWidthCm === 14.8 && props.stageHeightCm === 21.0);
    const isLandscape = props.stageWidthCm > props.stageHeightCm;

  return (
    <div className="w-full bg-brand-surface/70 backdrop-blur-xl p-2 rounded-2xl flex items-center justify-between gap-2 flex-wrap">
        
        {/* Left Side */}
        <div className="flex items-center gap-2 md:gap-4 flex-wrap">
            <div className="flex items-center gap-1.5">
                <ActionButton onClick={props.onUndo} disabled={!props.canUndo} title="Desfazer (Ctrl+Z)" icon="undo" />
                <ActionButton onClick={props.onRedo} disabled={!props.canRedo} title="Refazer (Ctrl+Y)" icon="redo" />
                <ActionButton 
                    onClick={() => onShowGuidesChange(!showGuides)}
                    title={showGuides ? "Ocultar Guias" : "Mostrar Guias"}
                    icon="sparkles"
                    isActive={showGuides}
                >
                    Guia
                </ActionButton>
            </div>

            <div className="flex items-end gap-2 flex-wrap">
                 <ControlInput label="Largura" value={props.stageWidthCm} onChange={onStageWidthChange} unit="cm" />
                 <ControlInput label="Altura" value={props.stageHeightCm} onChange={onStageHeightChange} unit="cm" />
                 <div className="flex items-center self-end pb-[1px]">
                     <ActionButton 
                        onClick={() => handleOrientationChange('portrait')} 
                        title="Orientação Retrato" 
                        icon="portrait" 
                        isActive={!isLandscape} 
                        className="rounded-r-none h-[42px] px-2.5"
                     />
                     <ActionButton 
                        onClick={() => handleOrientationChange('landscape')} 
                        title="Orientação Paisagem" 
                        icon="landscape" 
                        isActive={isLandscape} 
                        className="rounded-l-none h-[42px] px-2.5"
                     />
                 </div>
                 <ControlInput label="Margem" value={props.marginCm} onChange={props.onMarginChange} unit="cm" min={0} />
                 <ControlInput label="Borda" value={props.safeMarginCm} onChange={props.onSafeMarginChange} unit="cm" min={0} />
            </div>
            
            <div>
              <label className="block text-xs font-medium text-brand-subtle mb-1">Tamanho do Botton</label>
              <div className="flex items-center gap-1.5 bg-brand-bg p-1 rounded-lg">
                <DiameterPresetButton label="2,5cm" size={2.5} currentSize={props.circleDiameterCm} onClick={props.onCircleDiameterChange} />
                <DiameterPresetButton label="3,5cm" size={3.5} currentSize={props.circleDiameterCm} onClick={props.onCircleDiameterChange} />
                <DiameterPresetButton label="4,5cm" size={4.5} currentSize={props.circleDiameterCm} onClick={props.onCircleDiameterChange} />
                <div className="relative">
                    <input
                        type="number" step="0.1" value={props.circleDiameterCm}
                        onChange={(e) => props.onCircleDiameterChange(Math.max(0.1, parseFloat(e.target.value) || 0.1))}
                        className="w-20 bg-brand-surface text-brand-text rounded-md p-1.5 pr-7 text-center focus:ring-2 focus:ring-brand-accent focus:outline-none no-spinners"
                        aria-label="Tamanho personalizado do botton"
                    />
                    <span className="absolute inset-y-0 right-0 flex items-center pr-2 pointer-events-none text-brand-subtle text-xs">cm</span>
                </div>
              </div>
            </div>
        </div>
        
        {/* Right Side */}
        <div className="flex items-center gap-2 md:gap-4 flex-wrap">
             <div className="flex items-center gap-2">
                <Icon icon="zoom-out" className="w-5 h-5 text-brand-subtle" />
                <input type="range" min="0.2" max="3" step="0.05" value={props.zoom} onChange={(e) => props.onZoomChange(parseFloat(e.target.value))} className="w-24" aria-label="Controlador de zoom" />
                <Icon icon="zoom-in" className="w-5 h-5 text-brand-subtle" />
            </div>

            <div className="flex items-center gap-2">
                 <ActionButton onClick={() => handlePresetClick(29.7, 21.0)} title="Palco A4" icon="image" isActive={isA4}>A4</ActionButton>
                 <ActionButton onClick={() => handlePresetClick(21.0, 14.8)} title="Palco A5" icon="image" isActive={isA5}>A5</ActionButton>
                 <ActionButton onClick={props.onExportPNG} title="Exportar como PNG" icon="image">PNG</ActionButton>
                 <ActionButton onClick={props.onExportPDF} title="Exportar como PDF" icon="download" className="!bg-red-500/80 hover:!bg-red-500 !text-white">PDF</ActionButton>
                 <ActionButton onClick={props.onExportBatch} title="Exportar todas as páginas como PDF" icon="pack" className="!bg-purple-600/80 hover:!bg-purple-600 !text-white">LOTE</ActionButton>
            </div>
            
            <div className="flex items-center gap-1.5">
              <ActionButton onClick={props.onShowHistory} title="Ver Histórico de Exportações" icon="history" />
              <button onClick={() => onThemeChange(theme === 'light' ? 'dark' : 'light')} className="h-10 w-10 flex items-center justify-center bg-brand-muted/80 hover:bg-brand-muted rounded-lg transition-colors" aria-label="Trocar tema">
                {theme === 'light' ? <Icon icon="moon" className="w-6 h-6" /> : <Icon icon="sun" className="w-6 h-6" />}
              </button>
            </div>
        </div>
    </div>
  );
};