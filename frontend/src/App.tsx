import { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { CadCanvas } from './components/CadCanvas';
import './App.css';

function App() {
  const [svgUrl, setSvgUrl] = useState<string | null>(null);

  const handleUploadComplete = (url: string) => {
    // Backend returns a relative URL usually, need to prepend host if using full path
    // But our api helper might handle it or we construct it.
    // The FileUpload calls uploadFile which returns { url: "..." }
    // Let's assume the url from backend is relative "/api/files/download/..." or absolute.
    // Our Controller returns /api/files/download/{filename}.
    // We need to prepend the backend host.
    const fullUrl = `http://localhost:5217${url}`;
    setSvgUrl(fullUrl);
  };

  return (
    <div className="app-container">
      {/* Header / Upload Area when no file */}
      {!svgUrl && (
        <div className="landing-page">
          <h1>OpenWebCAD</h1>
          <p>Free Web-Based DWG Viewer & Editor</p>
          <div style={{ maxWidth: '500px', margin: '0 auto' }}>
            <FileUpload onUploadComplete={handleUploadComplete} />
          </div>
        </div>
      )}

      {/* Editor Area */}
      {svgUrl && (
        <CadCanvas svgUrl={svgUrl} />
      )}
    </div>
  );
}

export default App;
