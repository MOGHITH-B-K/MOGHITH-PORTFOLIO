export function processImageFile(
  file: File,
  callback: (dataUrl: string) => void,
  onError?: (reason: string) => void
): void {
  if (!file) return;
  const reader = new FileReader();
  reader.onerror = function () {
    onError?.('Could not read the selected image file.');
  };
  reader.onload = function (e) {
    const result = e.target?.result as string;
    if (!result) {
      onError?.('Selected image file appears empty.');
      return;
    }
    const img = new Image();
    img.onerror = function () {
      onError?.('Unsupported or corrupted image file.');
    };
    img.onload = function () {
      const canvas = document.createElement("canvas");
      let width = img.width;
      let height = img.height;
      const maxDim = 900;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        onError?.('Could not initialize image canvas.');
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.8);
      callback(dataUrl);
    };
    img.src = result;
  };
  reader.readAsDataURL(file);
}

export function generateId(): string {
  return "id_" + Math.random().toString(36).slice(2, 11);
}
