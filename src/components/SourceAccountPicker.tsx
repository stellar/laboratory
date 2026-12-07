"use client";

import { useState } from "react";

import { Routes } from "@/constants/routes";

import { SdsLink } from "@/components/SdsLink";
import { PubKeyPicker } from "@/components/FormElements/PubKeyPicker";
import { AddressSelector } from "@/components/AddressSelector";

type SourceAccountPickerProps = {
  value: string;
  error: string | undefined;
  onChange: (val: string) => void;
  disabled?: boolean;
};

export const SourceAccountPicker = ({
  value,
  error,
  onChange,
  disabled,
}: SourceAccountPickerProps) => {
  const [isSelectorOpen, setIsSelectorOpen] = useState(false);

  return (
    <div className="SourceAccountPicker">
      <PubKeyPicker
        id="source_account"
        label="Source account"
        value={value}
        error={error}
        onChange={(e) => {
          onChange(e.target.value);
        }}
        rightElement={
          <AddressSelector.Button
            mode="public"
            onClick={() => setIsSelectorOpen(!isSelectorOpen)}
            disabled={disabled}
          />
        }
        disabled={disabled}
        note={
          <>
            If you don’t have an account yet, you can create and fund a test net
            account with the{" "}
            <SdsLink href={Routes.ACCOUNT_CREATE}>account creator</SdsLink>.
          </>
        }
        infoLink="https://developers.stellar.org/docs/learn/glossary#source-account"
      />
      <AddressSelector.Dropdown
        mode="public"
        onChange={onChange}
        isOpen={isSelectorOpen}
        onClose={() => setIsSelectorOpen(false)}
      />
    </div>
  );
};
