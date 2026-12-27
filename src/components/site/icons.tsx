/** Brand glyphs, which lucide no longer ships. */
export function WhatsAppIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 2a9.9 9.9 0 0 0-8.5 15L2 22l5.2-1.4A10 10 0 1 0 12 2m0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-3-.2-.3A8.2 8.2 0 1 1 12 20.200m4.600-6.100c-.3-.1-1.500-.7-1.700-.8s-.4-.1-.6.1-.6.8-.8 1c-.1.200-.3.200-.5.100a6.700 6.700 0 0 1-3.400-3c-.2-.4.300-.4.700-1.300v-.4L9.500 8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.300 3 3 0 0 0-.9 2.200c0 1.300 1 2.600 1.100 2.700s1.900 2.900 4.600 4c1.700.8 2.400.8 3.200.7.500 0 1.500-.6 1.700-1.200s.2-1.100.2-1.200-.3-.2-.5-.300" />
    </svg>
  );
}
export function InstagramIcon({ className = "size-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="5.500" /><circle cx="12" cy="12" r="4.200" /><circle cx="17.300" cy="6.700" r="0.600" fill="currentColor" />
    </svg>
  );
}
