import { useRef, useState, useCallback } from 'react';
import { TextField, Button, Thumbnail, InlineStack } from '@shopify/polaris';
import { ImageIcon, UploadIcon } from '@shopify/polaris-icons';

/**
 * Image field with a "Upload" button that pushes the file to Shopify Files
 * (via /api/upload-image) and fills in the returned CDN URL. The URL text
 * field stays editable as a manual fallback.
 */
export function ImageUploadField({
  label = 'Image',
  value = '',
  onChange,
  placeholder = 'https://example.com/image.jpg',
  helpText,
}) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');

  const handleFile = useCallback(
    async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      setError('');
      setUploading(true);
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload-image', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (data?.success && data.url) {
          onChange?.(data.url);
        } else {
          setError(data?.error || 'Upload failed');
        }
      } catch (err) {
        setError(err.message || 'Upload failed');
      } finally {
        setUploading(false);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [onChange]
  );

  return (
    <div>
      <InlineStack gap="300" blockAlign="end" wrap={false}>
        {value ? (
          <Thumbnail source={value} alt="" size="small" />
        ) : (
          <Thumbnail source={ImageIcon} alt="" size="small" />
        )}
        <div style={{ flex: 1, minWidth: 0 }}>
          <TextField
            label={label}
            value={value}
            onChange={onChange}
            autoComplete="off"
            placeholder={placeholder}
            helpText={helpText}
            error={error}
          />
        </div>
      </InlineStack>
      <div style={{ marginTop: 8 }}>
        <Button
          icon={UploadIcon}
          size="slim"
          loading={uploading}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? 'Uploading…' : 'Upload image'}
        </Button>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFile}
        />
      </div>
    </div>
  );
}
