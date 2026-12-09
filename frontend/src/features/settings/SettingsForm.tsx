"use client";

import { useState, type ChangeEvent, type SubmitEvent } from "react";
import { Alert } from "@/components/Alert";
import { Button } from "@/components/Button";
import { Input } from "@/components/Input";
import { formErrors } from "@/lib/api";
import { useSettings, useUpdateSettings } from "./hooks";
import { formatChange, SETTING_LABELS } from "./labels";
import type { SettingField, SettingValues } from "./types";

function Form({ initial }: { initial: SettingValues }) {
  const [form, setForm] = useState(initial);
  const save = useUpdateSettings();
  const errors = formErrors(save.error);

  function onChange(field: SettingField) {
    return (event: ChangeEvent<HTMLInputElement>) =>
      setForm((current) => ({ ...current, [field]: event.target.value }));
  }

  function onSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    // backend vrednosti normalizira, npr. 0.1 → 0.10
    save.mutate(form, { onSuccess: (result) => setForm(result.values) });
  }

  return (
    <form noValidate onSubmit={onSubmit} className="max-w-xl space-y-4">
      {save.data && (
        <Alert tone="success">
          <p className="font-medium">{save.data.message}</p>
          {save.data.changes.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {save.data.changes.map((change) => (
                <li key={change.field}>{formatChange(change)}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}
      {errors.message && <Alert>{errors.message}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2">
        {SETTING_LABELS.map(({ field, label }) => (
          <Input
            key={field}
            label={label}
            name={field}
            inputMode={field === "finePerDay" || field === "fineLimit" ? "decimal" : "numeric"}
            value={form[field]}
            onChange={onChange(field)}
            error={errors.fields[field]}
          />
        ))}
      </div>

      <Button type="submit" disabled={save.isPending}>
        {save.isPending ? "Shranjujem …" : "Shrani pravila"}
      </Button>
    </form>
  );
}

export function SettingsForm() {
  const settings = useSettings();

  if (settings.isPending) return <p className="text-zinc-600">Nalagam pravila …</p>;
  if (settings.isError) return <Alert>{settings.error.message}</Alert>;
  return <Form initial={settings.data} />;
}
