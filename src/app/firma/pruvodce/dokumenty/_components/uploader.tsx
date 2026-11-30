"use client";

import { FileDropzone, UploadItem } from "@/components/ui/file-dropzone";
import { ALLOWED_MIME } from "@/lib/documents/types";
import { useUploads } from "./upload-context";

export function Uploader({ maxSizeMb }: { maxSizeMb: number }) {
  const { uploads, upload, dismiss, retry } = useUploads();
  return (
    <div className="flex flex-col gap-3">
      <FileDropzone
        accept={ALLOWED_MIME}
        acceptExtensions={["pdf", "jpg", "jpeg", "png", "xlsx", "csv"]}
        maxSizeMb={maxSizeMb}
        camera
        title="Nahrajte dokumenty"
        onFilesAccepted={(files) => upload(files)}
      />
      {uploads.length > 0 ? (
        <ul aria-label="Nahrávané soubory" className="flex flex-col gap-2">
          {uploads.map((u) => (
            <UploadItem
              key={u.key}
              name={u.name}
              sizeBytes={u.size}
              mimeType={u.type}
              status={u.status}
              progress={u.progress}
              errorMessage={u.error}
              onRetry={() => retry(u.key)}
              onRemove={u.status === "error" ? () => dismiss(u.key) : undefined}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
