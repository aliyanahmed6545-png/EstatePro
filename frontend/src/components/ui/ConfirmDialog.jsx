import Modal from "./Modal.jsx";
import Button from "./Button.jsx";
import Alert from "./Alert.jsx";

// "Are you sure?" pop-up for important actions such as deactivating a user
export default function ConfirmDialog({ open, title, message, confirmLabel, danger, loading, error, onConfirm, onClose }) {
  return (
    <Modal open={open} title={title} onClose={onClose} width="max-w-md">
      <div className="flex flex-col gap-4">
        <p className="text-ink-soft">{message}</p>
        <Alert>{error}</Alert>
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
