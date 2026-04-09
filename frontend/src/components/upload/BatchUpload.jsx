import FileUpload from "./FileUpload.jsx";
import FilePreview from "./FilePreview.jsx";

export default function BatchUpload({ files, onFiles, onRemove }) {
  return (
    <>
      <FileUpload multiple onFiles={onFiles} />
      <FilePreview files={files} allowRemove onRemove={onRemove} />
    </>
  );
}

