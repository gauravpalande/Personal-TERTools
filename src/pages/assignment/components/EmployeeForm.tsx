// components/EmployeeForm.tsx
import React from "react";
import { EMPLOYEE_FIELDS, EmployeeFieldConfig } from "./employeeFieldConfig";

export type EmployeeFormValues = Record<string, any>;

type EmployeeFormProps = {
  values: EmployeeFormValues;
  onChange: (values: EmployeeFormValues) => void;
  onSubmit: () => void;
  onCancel: () => void;
  submitLabel?: string;
  isSubmitting?: boolean;
};

export const EmployeeForm: React.FC<EmployeeFormProps> = ({
  values,
  onChange,
  onSubmit,
  onCancel,
  submitLabel = "Save",
  isSubmitting,
}) => {
  const handleFieldChange = (field: EmployeeFieldConfig, rawValue: any) => {
    let value: any = rawValue;

    switch (field.type) {
      case "number":
        value = rawValue === "" ? null : Number(rawValue);
        break;
      case "boolean":
        value = Boolean(rawValue);
        break;
      case "date":
        value = rawValue || null; // keep yyyy-mm-dd; backend can convert
        break;
      default:
        break;
    }

    onChange({ ...values, [field.key]: value });
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
      className="space-y-4"
    >
      {EMPLOYEE_FIELDS.map((field) => {
        const value = values[field.key] ?? "";

        if (field.readOnly) {
          return (
            <div key={field.key} className="flex flex-col">
              <label className="text-sm font-medium mb-1">{field.label}</label>
              <div className="px-3 py-2 border rounded bg-gray-100 text-sm">
                {String(value || "")}
              </div>
            </div>
          );
        }

        if (field.type === "boolean") {
          return (
            <div key={field.key} className="flex items-center gap-2">
              <input
                id={field.key}
                type="checkbox"
                checked={Boolean(value)}
                onChange={(e) => handleFieldChange(field, e.target.checked)}
              />
              <label htmlFor={field.key} className="text-sm">
                {field.label}
              </label>
            </div>
          );
        }

        if (field.type === "select" && field.options) {
          return (
            <div key={field.key} className="flex flex-col">
              <label className="text-sm font-medium mb-1" htmlFor={field.key}>
                {field.label}
              </label>
              <select
                id={field.key}
                className="border rounded px-3 py-2 text-sm"
                value={value ?? ""}
                onChange={(e) => handleFieldChange(field, e.target.value)}
              >
                <option value="">Select...</option>
                {field.options.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          );
        }

        const inputType =
          field.type === "number" || field.type === "date"
            ? field.type
            : "text";

        return (
          <div key={field.key} className="flex flex-col">
            <label className="text-sm font-medium mb-1" htmlFor={field.key}>
              {field.label}
            </label>
            <input
              id={field.key}
              type={inputType}
              className="border rounded px-3 py-2 text-sm"
              value={value ?? ""}
              placeholder={field.placeholder}
              onChange={(e) => handleFieldChange(field, e.target.value)}
            />
          </div>
        );
      })}

      <div className="flex justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 text-sm border rounded"
          disabled={isSubmitting}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="px-4 py-2 text-sm rounded bg-blue-600 text-white disabled:opacity-60"
          disabled={isSubmitting}
        >
          {isSubmitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
};
