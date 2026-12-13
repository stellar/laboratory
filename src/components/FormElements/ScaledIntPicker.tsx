import React, { useEffect, useRef, useState } from "react";
import { Input, Select } from "@stellar/design-system";

import { scaleAmount } from "@/helpers/scaleAmount";

import "./ScaledIntPicker.scss";

/** The decimal scales a token amount can use. */
export const AMOUNT_SCALES = [0, 3, 6, 7, 9, 12, 15, 18];

type ScaledIntPickerProps = {
  id: string;
  label: React.ReactNode;
  /** The amount as typed, e.g. `1.5`. */
  value: string;
  /** The number of decimals the amount is scaled by. */
  scale: number;
  error?: string;
  /**
   * Called with the raw integer the contract receives, the amount as typed and
   * the number of decimals it was scaled by.
   */
  onChange: (
    scaledValue: string,
    rawValue: string,
    scale: number,
  ) => void;
};

/**
 * Numeric input for a large integer contract argument, with a scale selector.
 *
 * The user types the amount the way they read it — `1.5` — and the picker
 * produces the raw integer the contract expects — `15000000` with a scale of
 * 7 decimals. Counting zeros by hand is the most common way to get a contract
 * call wrong, and the failure is silent: a value off by one digit is still a
 * valid `i128`.
 */
export const ScaledIntPicker = ({
  id,
  label,
  value,
  scale,
  error,
  onChange,
}: ScaledIntPickerProps) => {
  const [text, setText] = useState(value);
  const [scaleError, setScaleError] = useState("");

  // The text the user typed, kept out of the effect's dependency list: the
  // effect must only run when the value of the form changes.
  const latest = useRef({ text, scale });
  latest.current = { text, scale };

  // The value changed from the outside — a different contract, a reset, or
  // the scale itself — so show it.
  useEffect(() => {
    const { text: currentText, scale: currentScale } = latest.current;

    if (scaleAmount(currentText, currentScale) !== value) {
      setText(value);
    }
  }, [value]);

  const applyScale = (raw: string, newScale: number) => {
    const scaled = scaleAmount(raw, newScale);

    if (scaled === null) {
      setScaleError(
        newScale === 0
          ? "Enter a whole number."
          : `Enter a number with at most ${newScale} decimal places.`,
      );
      return;
    }

    setScaleError("");
    onChange(scaled, raw, newScale);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setText(raw);

    applyScale(raw, scale);
  };

  const handleScaleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    applyScale(text, Number(e.target.value));
  };

  return (
    <div className="ScaledIntPicker">
      <Input
        id={id}
        fieldSize="md"
        label={label}
        value={text}
        error={error || scaleError || undefined}
        onChange={handleChange}
      />

      <Select
        id={`${id}-scale`}
        fieldSize="md"
        label="Decimals"
        value={String(scale)}
        onChange={handleScaleChange}
      >
        {AMOUNT_SCALES.map((option) => (
          <option key={option} value={String(option)}>
            {option === 0 ? "Raw" : `×10^${option}`}
          </option>
        ))}
      </Select>
    </div>
  );
};
