export default function BallotSymbol({size = 18}: {size?: number}) {
  return (
    <svg aria-hidden="true" focusable="false" width={size} height={size}
      viewBox="0 0 64 64" fill="none" stroke="currentColor"
      strokeWidth="3.6" strokeLinejoin="round" strokeLinecap="round">
      <path d="M12 32h40l7 10v15H5V42z" fill="#faf9f5"/>
      <path d="M5 42h54M21 36h22"/>
      <path d="m19 15 19-9 10 20-19 9z" fill="#faf9f5"/>
      <path d="m27 20 5 2 4-9"/>
    </svg>
  );
}
