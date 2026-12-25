import { useId, useRef, useState } from 'react';
import { UploadCloud } from 'lucide-react';

interface UploadDropzoneProps {
  title: string;
  subtitle: string;
  buttonLabel: string;
  onFileSelected: (file: File) => void;
  disabled?: boolean;
  accept?: string;
}

export function UploadDropzone({
  title,
  subtitle,
  buttonLabel,
  onFileSelected,
  disabled = false,
  accept = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
}: UploadDropzoneProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files || !files.length || disabled) return;
    onFileSelected(files[0]);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      className={`dropzone${dragging ? ' dragging' : ''}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        handleFiles(e.dataTransfer.files);
      }}
    >
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={accept}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <UploadCloud size={22} color="var(--accent)" aria-hidden="true" />
      <div className="dropzone-title">{title}</div>
      <div className="dropzone-sub">{subtitle}</div>
      <label
        htmlFor={inputId}
        className="btn btn-secondary btn-sm"
        style={{ marginTop: 6, pointerEvents: disabled ? 'none' : 'auto' }}
      >
        {buttonLabel}
      </label>
    </div>
  );
}
