import { Icon } from "./Icon";

type SearchBoxProps = { readonly value: string; readonly onChange: (value: string) => void; readonly placeholder: string; readonly label: string };

export function SearchBox({ value, onChange, placeholder, label }: SearchBoxProps) {
  return (
    <label className="search">
      <Icon name="search" />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={label} />
    </label>
  );
}
