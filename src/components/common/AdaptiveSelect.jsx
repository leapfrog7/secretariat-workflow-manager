import { useEffect, useId, useMemo, useState } from 'react';
import { controlClassName as sharedControlClassName } from '../ui/FormControls';
import { cx } from '../ui/utils';

function normalizeOptions(options) {
  return options.map((option) => (
    typeof option === 'string'
      ? { label: option, value: option }
      : { label: String(option.label ?? option.value ?? ''), value: String(option.value ?? '') }
  ));
}

export default function AdaptiveSelect({
  label,
  ariaLabel,
  value = '',
  options = [],
  onChange,
  placeholder = 'Select',
  includeBlank = true,
  disabled = false,
  required = false,
  error = '',
  hint = '',
  searchThreshold = 8,
  className = '',
  labelClassName = 'text-xs font-semibold text-slate-700',
  controlClassName = 'h-10',
}) {
  const listId = useId();
  const items = useMemo(() => normalizeOptions(options), [options]);
  const selected = items.find((item) => item.value === String(value || ''));
  const [query, setQuery] = useState('');
  const searchable = items.length > searchThreshold;

  useEffect(() => {
    setQuery('');
  }, [selected?.label, value]);

  const labelContent = label ? (
    <span className={`mb-1 block ${labelClassName}`}>
      {label}
      {required && <span className="text-red-700"> *</span>}
    </span>
  ) : null;

  if (!searchable) {
    return (
      <label className={`block ${className}`}>
        {labelContent}
        <select
          value={value || ''}
          onChange={(event) => onChange(event.target.value)}
          disabled={disabled}
          required={required}
          aria-label={ariaLabel || (!label ? placeholder : undefined)}
          className={cx(sharedControlClassName, controlClassName)}
        >
          {includeBlank && <option value="">{placeholder}</option>}
          {items.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
        {error && <span className="mt-1 block text-xs text-red-700">{error}</span>}
      </label>
    );
  }

  const matches = items.filter((item) => item.label.toLowerCase().includes(query.toLowerCase()));
  const visible = selected && !matches.includes(selected) ? [selected, ...matches] : matches;
  return (
    <div className={cx('space-y-1', className)}>
      <label className="block" htmlFor={listId}>{labelContent || ariaLabel || placeholder}</label>
      <input type="search" value={query} disabled={disabled} aria-label={`Search ${label || ariaLabel || 'options'}`}
        placeholder="Type to narrow the list" className={cx(sharedControlClassName, controlClassName)}
        onChange={(event) => setQuery(event.target.value)} />
      <select id={listId} value={value || ''} disabled={disabled} required={required}
        onChange={(event) => { onChange(event.target.value); setQuery(''); }}
        className={cx(sharedControlClassName, controlClassName)}>
        {(includeBlank || !value) && <option value="">{placeholder}</option>}
        {visible.map((item) => <option key={item.value} value={item.value}>
          {item.label}{items.some((other) => other !== item && other.label === item.label) ? ` · ${item.value}` : ''}
        </option>)}
      </select>
      <p aria-live="polite" className="text-xs text-slate-500">{query ? matches.length ? 'Choose a match below to change the selection.' : 'No matches. Try another search.' : hint}</p>
      {error && <span className="block text-xs text-red-700">{error}</span>}
    </div>
  );
}
