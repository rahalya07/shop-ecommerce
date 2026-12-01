// type: 'error' | 'success'
export default function Message({ type = 'error', children }) {
  if (!children) return null;
  const color = type === 'error' ? 'border-danger/40 bg-danger/10 text-danger' : 'border-success/40 bg-success/10 text-success';
  return <p role="alert" className={`mb-4 rounded-lg border px-3 py-2 text-sm ${color}`}>{children}</p>;
}
