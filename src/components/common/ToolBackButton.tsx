import React from 'react';
import { ArrowLeft } from 'lucide-react';

interface ToolBackButtonProps {
  onBack?: () => void;
  className?: string;
}

export const ToolBackButton: React.FC<ToolBackButtonProps> = ({ onBack, className = '' }) => {
  const handleClick = () => {
    if (onBack) {
      onBack();
    } else if (typeof window !== 'undefined') {
      if (window.history.length > 1) {
        window.history.back();
      } else {
        window.location.href = '/';
      }
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Back"
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#FD1843] transition-colors cursor-pointer mb-2.5 -ml-1 px-1.5 py-1 rounded-md hover:bg-rose-50/80 focus:outline-none focus:ring-1 focus:ring-[#FD1843]/30 group ${className}`}
    >
      <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-0.5" />
      <span>Back</span>
    </button>
  );
};
