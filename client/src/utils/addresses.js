export function formatAddress(addr) {
  if (!addr) return '';
  return [addr.fullName, addr.phone, addr.street, addr.city, addr.state, addr.postalCode]
    .filter(Boolean)
    .join(', ');
}
