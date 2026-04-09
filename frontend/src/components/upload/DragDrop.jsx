import { useRef } from "react";

export default function DragDrop({ multiple, onFiles }) {
  const inputRef = useRef(null);

  return (
    <div
      className="drop"
      onDragOver={(e) => {
        e.preventDefault();
        e.currentTarget.style.outline = "2px solid rgba(124,58,237,0.35)";
      }}
      onDragLeave={(e) => {
        e.currentTarget.style.outline = "none";
      }}
      onDrop={(e) => {
        e.preventDefault();
        e.currentTarget.style.outline = "none";
        onFiles?.(e.dataTransfer?.files);
      }}
    >
      <div className="dropLeft">
        <div className="cloud" />
        <div className="dropText">
          <div className="big">Drag and drop {multiple ? "files" : "a file"} here</div>
          <div className="small">Limit 200MB per file · WAV, MP3, FLAC</div>
        </div>
      </div>
      <button className="browseBtn" onClick={() => inputRef.current?.click()} type="button">
        Browse files
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="audio/*"
        multiple={!!multiple}
        style={{ display: "none" }}
        onChange={(e) => {
          onFiles?.(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

