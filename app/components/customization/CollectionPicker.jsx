import { useState, useMemo, useCallback } from 'react';
import { Combobox, Listbox, Icon, Text } from '@shopify/polaris';
import { SearchIcon, CollectionIcon } from '@shopify/polaris-icons';

/**
 * Searchable collection picker — drop-in replacement for a bare <Select> of
 * collections. Filters by title as you type and shows the chosen collection's
 * title (not its handle).
 *
 * Props:
 *  - collections: [{ id, title, handle }]
 *  - value:       selected collection handle ('' for none)
 *  - onChange:    (handle) => void
 *  - label, error, placeholder
 */
export function CollectionPicker({
  collections = [],
  value = '',
  onChange,
  label = 'Collection',
  error,
  placeholder = 'Search collections…',
}) {
  const [inputValue, setInputValue] = useState('');
  const [active, setActive] = useState(false);

  const selected = useMemo(
    () => collections.find((c) => c.handle === value) || null,
    [collections, value]
  );

  const filtered = useMemo(() => {
    const q = inputValue.trim().toLowerCase();
    if (!q) return collections.slice(0, 100);
    return collections
      .filter((c) => (c.title || '').toLowerCase().includes(q) || (c.handle || '').toLowerCase().includes(q))
      .slice(0, 100);
  }, [collections, inputValue]);

  const handleSelect = useCallback(
    (handle) => {
      onChange?.(handle);
      setInputValue('');
      setActive(false);
    },
    [onChange]
  );

  // What the text field shows when not actively searching.
  const displayValue = active
    ? inputValue
    : selected
      ? selected.title
      : '';

  const options = filtered.map((c) => (
    <Listbox.Option
      key={c.handle}
      value={c.handle}
      selected={c.handle === value}
      accessibilityLabel={c.title}
    >
      <Listbox.TextOption selected={c.handle === value}>
        {c.title}
      </Listbox.TextOption>
    </Listbox.Option>
  ));

  return (
    <Combobox
      activator={
        <Combobox.TextField
          label={label}
          labelHidden={false}
          prefix={<Icon source={selected ? CollectionIcon : SearchIcon} tone="subdued" />}
          value={displayValue}
          onChange={(v) => { setInputValue(v); setActive(true); }}
          onFocus={() => setActive(true)}
          onBlur={() => setActive(false)}
          placeholder={placeholder}
          autoComplete="off"
          error={error}
          clearButton
          onClearButtonClick={() => { handleSelect(''); }}
        />
      }
    >
      {options.length > 0 ? (
        <Listbox onSelect={handleSelect}>{options}</Listbox>
      ) : collections.length === 0 ? (
        <div style={{ padding: '14px 16px', maxWidth: 320 }}>
          <Text as="p" variant="bodySm" fontWeight="semibold">No collections in your store yet</Text>
          <div style={{ marginTop: 4 }}>
            <Text as="p" tone="subdued" variant="bodySm">
              Create a collection in your Shopify admin (Products → Collections), then reopen
              this page to pick it here.
            </Text>
          </div>
        </div>
      ) : (
        <div style={{ padding: '12px 16px' }}>
          <Text as="span" tone="subdued" variant="bodySm">No collections match “{inputValue}”.</Text>
        </div>
      )}
    </Combobox>
  );
}
