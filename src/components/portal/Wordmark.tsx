interface WordmarkProps {
  /** Light text for the navy header bar. */
  onDark?: boolean;
  className?: string;
}

/** BIG INVISIBLE, with INVISIBLE in the site's pink. */
export default function Wordmark({ onDark = false, className = '' }: WordmarkProps) {
  return (
    <span
      className={`font-extrabold tracking-[-0.03em] ${onDark ? 'text-white' : 'text-portal-navy'} ${className}`}
    >
      BIG <span className="text-portal-pink">INVISIBLE</span>
    </span>
  );
}
