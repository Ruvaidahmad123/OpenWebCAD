# OpenWebCAD

A free, web-based CAD application for viewing and editing DWG files.

## Prerequisites

1.  **.NET 8.0 SDK** (for Backend)
2.  **Node.js & npm** (for Frontend)
3.  **LibreDWG** (`dwg2SVG` tool) OR **ODA File Converter**
    *   *Note: Without these tools, the backend will use a mock conversion mode for testing.*

## Setup & Run

### 1. Backend

```powershell
cd OpenWebCAD/backend/OpenWebCAD.Backend
dotnet run
```
The backend will start at `http://localhost:5000` (or similar, check console output).

### 2. Frontend

```powershell
cd OpenWebCAD/frontend
npm install
npm run dev
```
The frontend will start at `http://localhost:5173`.

## Usage

1.  Open the frontend URL.
2.  Click "Upload DWG / DXF".
3.  Select a `.dwg` file.
4.  The file will be converted (mocked if no tool installed) and displayed on the canvas.
5.  Use the toolbar to:
    *   **Select**: Click and drag objects.
    *   **Pan**: Drag the canvas.
    *   **Draw**: Add Rectangles or Circles.
    *   **Delete**: Select an object and click the trash icon.
    *   **Export**: Save your changes as SVG.

## Limitations

*   **Conversion**: Relies on external CLI tools. Accuracy depends on the tool used (LibreDWG is good but not perfect).
*   **Editing**: Basic 2D shapes only. Complex block references or dimensions might not scale perfectly.
*   **Performance**: Large DWG files converted to SVG can be heavy for the browser canvas.
