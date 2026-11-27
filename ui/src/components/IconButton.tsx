import { Icon, type IconName } from "./Icon";

type IconButtonProps = {
  readonly icon: IconName;
  readonly label: string;
  readonly onClick: () => void;
  readonly tone?: "plain" | "danger";
  readonly disabled?: boolean;
};

export function IconButton({ icon, label, onClick, tone = "plain", disabled = false }: IconButtonProps) {
  return (
    <button type="button" className={`icon-btn icon-btn-${tone}`} aria-label={label} data-tip={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} />
    </button>
  );
}
