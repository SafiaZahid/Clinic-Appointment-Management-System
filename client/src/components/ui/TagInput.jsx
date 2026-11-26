import { useState } from "react";
import Icon from "./Icon";

/** Free-text list editor: type and press Enter or comma to add, Backspace on empty input removes the last. */
export default function TagInput({ value = [], onChange, placeholder = "Type and press Enter", max = 30, id, label }) {
  const [text, setText] = useState("");

  const add = (raw) => {
    const t = raw.trim().replace(/,$/, "").trim();
    if (!t) return;
    if (value.length >= max) return;
    if (value.some((v) => v.toLowerCase() === t.toLowerCase())) {
      setText("");
      return;
    }
    onChange([...value, t.slice(0, 80)]);
    setText("");
  };

  return (
    <div className="tag-input" onClick={(e) => e.currentTarget.querySelector("input")?.focus()}>
      {value.map((v) => (
        <span key={v} className="chip">
          {v}
          <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} aria-label={`Remove ${v}`}>
            <Icon name="x" size={13} />
          </button>
        </span>
      ))}
      <input
        id={id}
        aria-label={label}
        value={text}
        placeholder={value.length ? "" : placeholder}
        onChange={(e) => {
          if (e.target.value.endsWith(",")) add(e.target.value);
          else setText(e.target.value);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            add(text);
          } else if (e.key === "Backspace" && !text && value.length) {
            onChange(value.slice(0, -1));
          }
        }}
        onBlur={() => add(text)}
      />
    </div>
  );
}
