import { useState } from "react";
import { ImageOff } from "lucide-react";

interface SafeIssueImageProps {
  src: string;
  alt: string;
  className?: string;
}

export function SafeIssueImage({ src, alt, className = "" }: SafeIssueImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 border border-slate-200 text-slate-500 p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <ImageOff className="w-6 h-6 mb-1.5 text-slate-400" aria-hidden="true" />
        <span className="text-xs font-medium text-slate-500 text-center">
          Photo unavailable
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
