import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";

export default function AutocompleteInput({
  label,
  value,
  onChange,
  onInputChange,
  onCreate,
  suggestions = [],
  placeholder = "",
}) {
  const [inputText, setInputText] = useState(value?.label || "");
  const [showSuggestions, setShowSuggestions] = useState(false);

  // keep input in sync with parent selected value
  useEffect(() => {
    setInputText(value?.label || "");
  }, [value?.id, value?.label]); // ✅ stable deps

  const handleInputChange = (e) => {
    const inputValue = e.target.value;
    setInputText(inputValue);

    if (!inputValue.trim()) {
      setShowSuggestions(false);
      onInputChange?.("");
      return;
    }

    setShowSuggestions(true);
    onInputChange?.(inputValue);
  };

  const handleSelectSuggestion = (suggestion) => {
    setInputText(suggestion.label);
    setShowSuggestions(false);
    onChange?.(suggestion);
  };

  const allowCreate =
    !!onCreate &&
    !!inputText.trim() &&
    !suggestions.some((s) => (s.label || "").toLowerCase() === inputText.toLowerCase());

  return (
    <div className="relative">
      <label className="block text-sm font-medium mb-1">{label}</label>

      <Input
        type="text"
        value={inputText}
        onChange={handleInputChange}
        placeholder={placeholder}
        onFocus={() => {
          if (inputText.trim()) setShowSuggestions(true);
        }}
        onBlur={() => {
          // small delay so click selection works
          setTimeout(() => setShowSuggestions(false), 120);
        }}
      />

      {showSuggestions && inputText.trim() && (
        <ul className="absolute z-10 bg-white border w-full mt-1 rounded max-h-40 overflow-y-auto shadow">
          {suggestions.map((s) => (
            <li
              key={s.id}
              onMouseDown={() => handleSelectSuggestion(s)}
              className="px-3 py-2 hover:bg-gray-100 cursor-pointer"
            >
              {s.label}
            </li>
          ))}

          {allowCreate && (
            <li
              onMouseDown={() => {
                onCreate?.(inputText);
                setShowSuggestions(false);
              }}
              className="px-3 py-2 hover:bg-blue-100 cursor-pointer font-semibold text-blue-700"
            >
              ➕ Create "{inputText}"
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
