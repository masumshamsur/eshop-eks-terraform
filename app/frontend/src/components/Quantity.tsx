import { MAX_QUANTITY } from '../cart';

interface Props {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

export function Quantity({ label, value, onChange }: Props) {
  return (
    <div className="quantity" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" aria-label="One less" disabled={value <= 1} onClick={() => onChange(value - 1)}>
        −
      </button>
      <output>{value}</output>
      <button type="button" aria-label="One more" disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)}>
        +
      </button>
    </div>
  );
}
