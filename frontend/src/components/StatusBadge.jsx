const statusStyles = {
  available: 'bg-accent2/15 text-accent2',
  sold: 'bg-accent3/15 text-accent3',
  returned: 'bg-amber-400/15 text-amber-400',
};

export default function StatusBadge({ status }) {
  const style = statusStyles[status] || statusStyles.available;

  return (
    <span
      className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-medium capitalize ${style}`}
    >
      {status}
    </span>
  );
}
