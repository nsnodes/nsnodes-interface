'use client';

import { useState } from 'react';
import Image from 'next/image';

interface SocietyLogoProps {
  name: string;
  icon?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
}

const sizeConfig = {
  xs: { container: 'w-6 h-6', px: 24, text: 'text-[9px]', border: 'border' },
  sm: { container: 'w-12 h-12', px: 48, text: 'text-sm', border: 'border-2' },
  md: { container: 'w-14 h-14', px: 56, text: 'text-xl', border: 'border-2' },
  lg: { container: 'w-20 h-20', px: 80, text: 'text-2xl', border: 'border-2' },
};

/**
 * Round society icon. Any image is cropped to a circle automatically:
 * it fills the whole circle (object-cover), centred, with no inner padding,
 * so icons need no pre-cropping. Falls back to the name's initials.
 */
export function SocietyLogo({ name, icon, size = 'md' }: SocietyLogoProps) {
  const cfg = sizeConfig[size];
  const [failed, setFailed] = useState(false);
  const showImage = Boolean(icon) && !failed;

  return (
    <div
      className={`flex-shrink-0 ${cfg.container} rounded-full ${cfg.border} border-border bg-muted flex items-center justify-center overflow-hidden relative`}
    >
      {showImage ? (
        <Image
          src={icon as string}
          alt={`${name} logo`}
          width={cfg.px}
          height={cfg.px}
          unoptimized={true}
          className="w-full h-full object-cover object-center"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className={`${cfg.text} font-bold font-mono text-primary`}>
          {name.substring(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
}
