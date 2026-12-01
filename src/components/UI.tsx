import React, { useState } from 'react';
import {
  BatteryCharging,
  Box,
  Camera,
  Cctv,
  Check,
  Download,
  Keyboard,
  Monitor,
  MonitorSpeaker,
  Network,
  Printer,
  Scale,
  ScanBarcode,
  Share,
  X,
} from 'lucide-react';
import { compressImageToDataUrl } from '../lib/formatters';
import { usePWAInstall } from '../hooks/usePWAInstall';

export const CategoryIcon: React.FC<{ iconKey?: string; className?: string }> = ({
  iconKey,
  className = 'w-5 h-5',
}) => {
  switch (iconKey) {
    case 'monitor-cpu':
      return <MonitorSpeaker className={className} />;
    case 'monitor':
      return <Monitor className={className} />;
    case 'printer':
      return <Printer className={className} />;
    case 'scan-barcode':
      return <ScanBarcode className={className} />;
    case 'scale':
      return <Scale className={className} />;
    case 'network':
      return <Network className={className} />;
    case 'cctv':
      return <Cctv className={className} />;
    case 'battery-charging':
      return <BatteryCharging className={className} />;
    case 'keyboard':
      return <Keyboard className={className} />;
    default:
      return <Box className={className} />;
  }
};

export const CategoryVisual: React.FC<{
  imageUrl?: string;
  iconKey?: string;
  alt: string;
  className?: string;
}> = ({ imageUrl, iconKey, alt, className = 'w-full h-24' }) => {
  const [imgError, setImgError] = useState(false);

  if (!imageUrl || imgError) {
    return (
      <div
        className={`${className} bg-gradient-to-br from-slate-100 to-slate-200/80 flex items-center justify-center text-slate-500`}
        aria-label={alt}
      >
        <CategoryIcon iconKey={iconKey} className="w-8 h-8" />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`${className} object-cover bg-slate-100`}
    />
  );
};

export const StatusLabel: React.FC<{
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info';
}> = ({ label, tone = 'neutral' }) => {
  const toneStyles: Record<NonNullable<typeof tone>, string> = {
    neutral: 'text-slate-600',
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
    info: 'text-blue-700',
  };
  const dotStyles: Record<NonNullable<typeof tone>, string> = {
    neutral: 'bg-slate-400',
    success: 'bg-emerald-600',
    warning: 'bg-amber-600',
    danger: 'bg-red-600',
    info: 'bg-blue-600',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${toneStyles[tone]}`}>
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotStyles[tone]}`} aria-hidden="true" />
      <span className="truncate">{label}</span>
    </span>
  );
};

export const BottomSheetModal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  maxWidth?: string;
}> = ({ open, onClose, title, subtitle, children, footer, maxWidth = 'sm:max-w-2xl' }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`w-full ${maxWidth} max-h-[92dvh] flex flex-col bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-xl overflow-hidden`}
      >
        <div className="sm:hidden w-10 h-1 bg-slate-300 rounded-full mx-auto mt-2.5 mb-1 shrink-0" />
        <div className="flex items-start justify-between gap-4 px-5 py-3.5 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-slate-900 truncate">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5 truncate">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] -mr-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900 transition-colors"
            aria-label="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">{children}</div>
        {footer && (
          <div className="px-5 py-3.5 border-t border-slate-200 bg-slate-50 shrink-0 pb-safe">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
};

export const PhotoPicker: React.FC<{
  photos: string[];
  onChange: (next: string[]) => void;
  maxPhotos?: number;
  label?: string;
}> = ({ photos, onChange, maxPhotos = 4, label = 'Fotos do registro' }) => {
  const [busy, setBusy] = useState(false);

  const handleFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    try {
      const remaining = Math.max(0, maxPhotos - photos.length);
      const selected = files.slice(0, remaining);
      const compressed = await Promise.all(selected.map((f) => compressImageToDataUrl(f)));
      onChange([...photos, ...compressed]);
    } catch (err) {
      console.error('Erro ao processar foto:', err);
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="block text-xs font-medium text-slate-700">{label}</label>
        <span className="text-xs text-slate-500 tabular-nums">
          {photos.length}/{maxPhotos}
        </span>
      </div>

      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
        {photos.map((src, idx) => (
          <div key={idx} className="relative aspect-square rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <img src={src} alt={`Foto ${idx + 1}`} className="w-full h-full object-cover" />
            <button
              type="button"
              onClick={() => onChange(photos.filter((_, i) => i !== idx))}
              className="absolute top-1 right-1 w-7 h-7 rounded-full bg-slate-900/75 text-white flex items-center justify-center"
              aria-label="Remover foto"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}

        {photos.length < maxPhotos && (
          <label className="aspect-square rounded-xl border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 flex flex-col items-center justify-center gap-1.5 text-slate-600 cursor-pointer transition-colors min-h-[84px]">
            <Camera className="w-5 h-5" />
            <span className="text-[11px] font-medium text-center px-1">
              {busy ? 'Processando...' : 'Câmera / Foto'}
            </span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleFiles}
              disabled={busy}
              className="sr-only"
            />
          </label>
        )}
      </div>
    </div>
  );
};

export const PWAInstallButton: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="min-h-[40px] inline-flex items-center gap-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium px-3 py-2 transition-colors whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        <span>{compact ? 'Instalar' : 'Instalar App'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium px-3 py-2 transition-colors whitespace-nowrap shrink-0"
        >
          <Share className="w-3.5 h-3.5" />
          <span>Instalar iOS</span>
        </button>

        <BottomSheetModal
          open={showIOSGuide}
          onClose={() => setShowIOSGuide(false)}
          title="Instalar no iPhone / iPad"
          subtitle="Adicione o aplicativo à tela inicial para uso em campo"
          maxWidth="sm:max-w-md"
        >
          <ol className="space-y-3 text-sm text-slate-700 list-decimal list-inside">
            <li>
              Toque no ícone <strong>Compartilhar</strong> na barra inferior ou superior do Safari.
            </li>
            <li>
              Role as opções e toque em <strong>Adicionar à Tela de Início</strong>.
            </li>
            <li>
              Confirme tocando em <strong>Adicionar</strong> no canto superior direito.
            </li>
          </ol>
          <button
            type="button"
            onClick={() => setShowIOSGuide(false)}
            className="w-full min-h-[44px] rounded-xl bg-slate-900 text-white text-sm font-medium mt-2"
          >
            Entendi
          </button>
        </BottomSheetModal>
      </>
    );
  }

  return null;
};

export const ToastBanner: React.FC<{
  message: string | null;
  tone?: 'success' | 'error';
  onClear: () => void;
}> = ({ message, tone = 'success', onClear }) => {
  if (!message) return null;
  return (
    <div
      className={`fixed top-16 right-4 left-4 sm:left-auto sm:w-96 z-50 rounded-xl px-4 py-3 shadow-lg border flex items-center justify-between gap-3 ${
        tone === 'error'
          ? 'bg-red-50 border-red-200 text-red-900'
          : 'bg-slate-900 border-slate-800 text-white'
      }`}
    >
      <div className="flex items-center gap-2 text-sm font-medium">
        {tone === 'success' && <Check className="w-4 h-4 text-emerald-400 shrink-0" />}
        <span>{message}</span>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="p-1 rounded-lg opacity-75 hover:opacity-100"
        aria-label="Fechar aviso"
      >
        <X className="w-4 h-4" />
      </button>
    </div>
  );
};
