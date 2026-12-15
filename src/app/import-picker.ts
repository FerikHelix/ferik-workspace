type PickerHandler = () => void;

let pickerHandler: PickerHandler | null = null;

export function registerImportPicker(handler: PickerHandler): () => void {
  pickerHandler = handler;
  return () => {
    if (pickerHandler === handler) pickerHandler = null;
  };
}

export function openImportPicker(): boolean {
  if (!pickerHandler) return false;
  pickerHandler();
  return true;
}
