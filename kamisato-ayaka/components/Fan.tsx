type Props = {
  className?: string;
};

const LEAF =
  'M2.04 14.25A11.5 11.5 0 0 1 21.96 14.25L15.03 18.25A3.5 3.5 0 0 0 8.97 18.25Z';

const RIBS = [
  'M10.25 16.97 6.25 10.04',
  'M12 16.5V8.5',
  'M13.75 16.97 17.75 10.04',
];

export default function Fan({ className }: Props) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={LEAF} />
      {RIBS.map((rib) => (
        <path key={rib} d={rib} />
      ))}
      <circle cx="12" cy="19.6" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}
