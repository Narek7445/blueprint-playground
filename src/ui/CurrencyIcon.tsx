import type { SVGProps } from 'react';

export default function CurrencyIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 20 20" aria-label="Currency" role="img" {...props}>
    <circle cx="10" cy="10" r="8" fill="#f4c45e" stroke="#b98222" strokeWidth="1.2" />
    <circle cx="10" cy="10" r="5.7" fill="none" stroke="#fff3c9" strokeWidth="1" />
    <path d="M12.8 6.8c-.6-.6-1.4-.9-2.5-.9-1.3 0-2.2.6-2.2 1.6 0 2.5 4.4 1 4.4 3.4 0 1-.9 1.8-2.4 1.8-1 0-2-.4-2.7-1.1M10.1 4.8v10.4" fill="none" stroke="#805516" strokeWidth="1.1" strokeLinecap="round" />
  </svg>;
}
