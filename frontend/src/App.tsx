import { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { CadCanvas } from './components/CadCanvas';
import './App.css';

function App() {
  const [svgUrl, setSvgUrl] = useState<string | null>(null);

  const handleUploadComplete = (url: string) => {
    const fullUrl = `http://localhost:5217${url}`;
    setSvgUrl(fullUrl);
  };

  const handleOpenFile = () => {
    // Reset to landing page so user can upload a new file
    setSvgUrl(null);
  };

  return (
    <div className="app-container">
      {!svgUrl && (
        <div className="landing-page">
          <h1>OpenWebCAD</h1>
          <p>Free Web-Based DWG Viewer &amp; Editor</p>
          <FileUpload onUploadComplete={handleUploadComplete} />
        </div>
      )}

      {svgUrl && (
        <CadCanvas svgUrl={svgUrl} onOpenFile={handleOpenFile} />
      )}
    </div>
  );
}

export default App;
