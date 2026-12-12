import { Icon } from "./ui-icon";

export function ModalClose({ onClose, autoFocus }: { onClose: () => void; autoFocus?: boolean }) {
  return <button type="button" className="button tertiary modal-close" aria-label="Fermer" title="Fermer"
    autoFocus={autoFocus} onClick={onClose}><Icon name="close" /></button>;
}
