import { useEffect, useState } from "react";
import { bulkCreateUnits } from "../../services/projectService.js";
import { getErrorMessage } from "../../services/api.js";
import { PURPOSE_OPTIONS, AREA_UNIT_OPTIONS, formatPkrDigits } from "../../utils/property.js";
import { UNIT_TYPE_OPTIONS, FLOOR_OPTIONS, isPlotUnit } from "../../utils/project.js";
import Modal from "../ui/Modal.jsx";
import TextField from "../ui/TextField.jsx";
import SelectField from "../ui/SelectField.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import { CheckboxField } from "../properties/FormSection.jsx";

const START = { prefix: "G-", from: "1", to: "10", digits: "2", unitType: "shop", purpose: "sale", floor: "0", block: "", areaValue: "", areaUnit: "sqft", price: "", priceOnRequest: false, bedrooms: "", bathrooms: "" };
const num = (v) => (v === "" ? undefined : Number(String(v).replace(/[,\s]/g, "")));

// Add many units at once: G-01 … G-20 with the same type, size and price.
// The server makes them all in ONE insertMany, as drafts; edit any unit afterwards.
export default function BulkAddUnitsModal({ open, projectId, onClose, onDone }) {
  const [f, setF] = useState(START);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open) {
      setF(START);
      setError("");
    }
  }, [open]);

  const set = (key) => (e) => setF((x) => ({ ...x, [key]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const from = Number(f.from);
  const to = Number(f.to);
  const digits = Number(f.digits) || 1;
  const valid = Number.isInteger(from) && Number.isInteger(to) && f.from !== "" && f.to !== "" && to >= from;
  const count = valid ? to - from + 1 : 0;
  const name = (n) => `${f.prefix}${String(n).padStart(digits, "0")}`;
  const preview = valid ? (count <= 3 ? Array.from({ length: count }, (_, i) => name(from + i)).join(", ") : `${name(from)}, ${name(from + 1)} … ${name(to)}`) : "";
  const plot = isPlotUnit(f.unitType);

  const save = async () => {
    setSaving(true);
    setError("");
    try {
      const body = {
        prefix: f.prefix,
        from,
        to,
        digits,
        unitType: f.unitType,
        purpose: f.purpose,
        floor: plot || f.floor === "" ? null : Number(f.floor),
        ...(f.block.trim() && { block: f.block.trim() }),
        ...(num(f.areaValue) && { area: { value: num(f.areaValue), unit: f.areaUnit } }),
        ...(f.priceOnRequest ? { priceOnRequest: true } : num(f.price) !== undefined && { price: num(f.price) }),
        ...(!plot && num(f.bedrooms) !== undefined && { bedrooms: num(f.bedrooms) }),
        ...(!plot && num(f.bathrooms) !== undefined && { bathrooms: num(f.bathrooms) }),
      };
      const result = await bulkCreateUnits(projectId, body);
      onDone(result.created);
    } catch (e) {
      const details = e.response?.data?.details?.map((d) => d.message) ?? [];
      setError([getErrorMessage(e), ...details.filter((d) => !getErrorMessage(e).includes(d))].join(" "));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal open={open} title="Add many units" onClose={() => !saving && onClose()} width="max-w-2xl">
      <div className="flex flex-col gap-4">
        <p className="text-[13px] text-muted">All units get the same details and start as drafts. Change any unit later on its own page.</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <TextField label="Prefix" value={f.prefix} maxLength={20} onChange={set("prefix")} />
          <TextField label="From number" inputMode="numeric" value={f.from} onChange={set("from")} />
          <TextField label="To number" inputMode="numeric" value={f.to} onChange={set("to")} />
          <SelectField label="Digits" options={[1, 2, 3, 4].map((d) => ({ value: String(d), label: d === 1 ? "1 (G-1)" : `${d} (G-${"0".repeat(d - 1)}1)` }))} value={f.digits} onChange={set("digits")} />
        </div>
        <p className="rounded-md bg-subtle px-3.5 py-2.5 text-[13px]" aria-live="polite" data-testid="bulk-preview">
          {valid ? (
            <>
              <span className="font-semibold">{count} units:</span> {preview}
              {count > 200 && <span className="text-error"> — at most 200 at once</span>}
            </>
          ) : (
            "Enter a first and last number."
          )}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField label="Unit type" options={UNIT_TYPE_OPTIONS} value={f.unitType} onChange={set("unitType")} />
          <SelectField label="Purpose" options={PURPOSE_OPTIONS} value={f.purpose} onChange={set("purpose")} />
          {!plot && <SelectField label="Floor" options={FLOOR_OPTIONS} value={f.floor} onChange={set("floor")} />}
          <TextField label="Block / tower (optional)" value={f.block} maxLength={60} onChange={set("block")} />
          <TextField label="Size (optional)" inputMode="decimal" value={f.areaValue} onChange={set("areaValue")} />
          <SelectField label="Size unit" options={AREA_UNIT_OPTIONS} value={f.areaUnit} onChange={set("areaUnit")} />
          <TextField
            label={f.purpose === "rent" ? "Rent per month (PKR, optional)" : "Price (PKR, optional)"}
            inputMode="numeric"
            value={f.price}
            disabled={f.priceOnRequest}
            hint={num(f.price) > 0 && !f.priceOnRequest ? `= PKR ${formatPkrDigits(num(f.price))}` : ""}
            onChange={set("price")}
          />
          <div className="flex items-end">
            <CheckboxField label="Price on request" checked={f.priceOnRequest} onChange={set("priceOnRequest")} />
          </div>
          {!plot && (
            <>
              <TextField label="Bedrooms (optional)" inputMode="numeric" value={f.bedrooms} onChange={set("bedrooms")} />
              <TextField label="Bathrooms (optional)" inputMode="numeric" value={f.bathrooms} onChange={set("bathrooms")} />
            </>
          )}
        </div>
        <Alert>{error}</Alert>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button loading={saving} disabled={!valid || count > 200} onClick={save}>
            {valid ? `Add ${count} units` : "Add units"}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
