type Props = {
  total: number;
  played: number;
  live: boolean;
};

export default function Pips({ total, played, live }: Props) {
  return (
    <span className="pips" aria-label={`Play ${Math.min(played, total)} of ${total}`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="pip" data-on={i < played} data-now={live && i === played - 1} />
      ))}
    </span>
  );
}
