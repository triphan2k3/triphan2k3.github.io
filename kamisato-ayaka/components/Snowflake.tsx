type Props = {
  className?: string;
};

const ARM = 'M12 12V2M12 6.2 9 3.5M12 6.2l3-2.7M12 9.6l-2.2-2M12 9.6l2.2-2';

export default function Snowflake({ className }: Props) {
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
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path key={angle} d={ARM} transform={`rotate(${angle} 12 12)`} />
      ))}
    </svg>
  );
}
