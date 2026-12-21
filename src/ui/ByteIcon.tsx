import type { SVGProps } from 'react';

export default function ByteIcon(props: SVGProps<SVGSVGElement>) {
  return <svg viewBox="0 0 20 20" aria-label="Bytes" role="img" {...props}>
    <rect x="2.2" y="2.2" width="15.6" height="15.6" rx="4" fill="#7658d6" stroke="#563bb0" strokeWidth="1.1" />
    <path d="M7 5.5h3.2a2 2 0 0 1 0 4H7zm0 4h3.6a2.3 2.3 0 0 1 0 4.6H7z" fill="none" stroke="#fff" strokeWidth="1.35" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
