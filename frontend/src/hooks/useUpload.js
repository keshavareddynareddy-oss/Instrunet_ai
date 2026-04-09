import { useCallback, useMemo, useState } from "react";

export function useUpload({ multiple }) {
  const [files, setFiles] = useState([]);

  const addFiles = useCallback(
    (fileList) => {
      const incoming = Array.from(fileList || []);
      if (!incoming.length) return;
      if (!multiple) {
        setFiles(incoming.slice(0, 1));
        return;
      }
      const map = new Map(files.map((f) => [`${f.name}-${f.size}-${f.lastModified}`, f]));
      for (const f of incoming) map.set(`${f.name}-${f.size}-${f.lastModified}`, f);
      setFiles(Array.from(map.values()));
    },
    [files, multiple],
  );

  const removeFile = useCallback(
    (id) => {
      setFiles(files.filter((f) => `${f.name}-${f.size}-${f.lastModified}` !== id));
    },
    [files],
  );

  const clear = useCallback(() => setFiles([]), []);

  const ids = useMemo(() => files.map((f) => `${f.name}-${f.size}-${f.lastModified}`), [files]);

  return { files, ids, addFiles, removeFile, clear };
}

