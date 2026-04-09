import DragDrop from "./DragDrop.jsx";

export default function FileUpload({ multiple, onFiles }) {
  return <DragDrop multiple={multiple} onFiles={onFiles} />;
}

