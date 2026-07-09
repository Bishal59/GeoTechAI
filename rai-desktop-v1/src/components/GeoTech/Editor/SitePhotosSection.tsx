import { Trash2, ImagePlus } from "lucide-react";

export interface SitePhotosSectionProps {
  sitePhotos: Array<{ url: string; title: string }>;
  isPrintMode: boolean;
  handlePhotoUpload: (
    index: number,
    e: React.ChangeEvent<HTMLInputElement>,
  ) => void;
  handleTitleChange: (index: number, newTitle: string) => void;
  handleRemovePhoto: (index: number) => void;
}

export function SitePhotosSection({
  sitePhotos,
  isPrintMode,
  handlePhotoUpload,
  handleTitleChange,
  handleRemovePhoto,
}: SitePhotosSectionProps) {
  if (isPrintMode && !sitePhotos.some((p) => p.url)) return null;

  return (
    <div
      className="w-full mt-12 print:mt-8 print:block"
      style={{ pageBreakBefore: "always" }}
    >
      <div className="grid grid-cols-2 gap-8">
        {sitePhotos.map((photo, index) => {
          if (isPrintMode && !photo.url) return null;
          return (
            <div
              key={index}
              className="flex flex-col break-inside-avoid print:break-inside-avoid"
            >
              {photo.url ?
                <div className="relative group rounded border border-slate-200 overflow-hidden bg-slate-50 flex-1 flex flex-col justify-center min-h-[300px]">
                  <img
                    src={photo.url}
                    alt={`Site photo ${index + 1}`}
                    className="w-full h-auto object-cover print:m-0"
                  />
                  <button
                    onClick={() => handleRemovePhoto(index)}
                    className="absolute top-2 right-2 bg-white/80 p-1.5 rounded-full shadow-sm opacity-0 group-hover:opacity-100 transition-opacity print:hidden text-red-500 hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              : <label className="border-2 border-dashed border-slate-300 rounded flex flex-col items-center justify-center min-h-[300px] cursor-pointer hover:bg-slate-50 transition-colors print:hidden text-slate-500">
                  <ImagePlus className="w-8 h-8 mb-2 text-slate-400" />
                  <span className="text-sm font-medium">
                    Click to upload image
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handlePhotoUpload(index, e)}
                  />
                </label>
              }
              {(photo.url || !isPrintMode) && (
                <textarea
                  value={photo.title}
                  onChange={(e) => handleTitleChange(index, e.target.value)}
                  placeholder="e.g. Plate 3: Backhoe setup at TP03 location"
                  rows={1}
                  ref={(el) => {
                    if (el) {
                      el.style.height = "auto";
                      el.style.height = `${el.scrollHeight}px`;
                    }
                  }}
                  className="mt-3 text-[14px] italic font-bold text-center text-slate-700 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-blue-500 focus:outline-none transition-colors print:border-none w-full print:text-black resize-none overflow-hidden"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
