import { SingleLineEditor } from '@/features/variables/single-line-editor'

interface UrlInputProps {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
}

export const UrlInput = ({ value, onChange, onSubmit }: UrlInputProps) => (
  <SingleLineEditor
    value={value}
    onChange={onChange}
    onSubmit={onSubmit}
    ariaLabel="URL"
    placeholder="{{base_url}}/endpoint"
    className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm transition-[border-color,box-shadow] focus-within:border-ring focus-within:ring-2 focus-within:ring-ring/25"
  />
)
