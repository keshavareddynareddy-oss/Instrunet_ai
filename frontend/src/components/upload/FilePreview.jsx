import { bytesToKb } from "../../utils/formatters.js";

export default function FilePreview({ files, onRemove, allowRemove }) {
  const list = Array.isArray(files) ? files : [];
  if (!list.length) return null;

  return (
    <div className="fileList">
      {list.map((f) => {
        const id = `${f.name}-${f.size}-${f.lastModified}`;
        return (
          <div className="fileRow" key={id}>
            <div className="doc" />
            <div>
              <div className="name">{f.name}</div>
              <div className="meta">{bytesToKb(f.size)}</div>
            </div>
            {allowRemove ? (
              <button className="xbtn" type="button" onClick={() => onRemove?.(id)} aria-label="Remove">
                x
              </button>
            ) : (
              <div />
            )}
          </div>
        );
      })}
    </div>
  );
}

