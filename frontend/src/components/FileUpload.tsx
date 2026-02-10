import React, { useState } from 'react';
import { uploadFile } from '../api';

interface FileUploadProps {
    onUploadComplete: (url: string) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onUploadComplete }) => {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            setUploading(true);
            setError(null);
            try {
                const result = await uploadFile(file);
                onUploadComplete(result.url);
            } catch (err) {
                console.error(err);
                setError('Upload failed. Please try again.');
            } finally {
                setUploading(false);
            }
        }
    };

    return (
        <div style={{ padding: '20px', border: '1px dashed #ccc', textAlign: 'center' }}>
            <input
                type="file"
                accept=".dwg,.dxf"
                onChange={handleFileChange}
                disabled={uploading}
                style={{ display: 'none' }}
                id="file-upload"
            />
            <label htmlFor="file-upload" style={{ cursor: 'pointer', padding: '10px 20px', backgroundColor: '#007bff', color: 'white', borderRadius: '5px' }}>
                {uploading ? 'Converting...' : 'Upload DWG / DXF'}
            </label>
            {error && <p style={{ color: 'red' }}>{error}</p>}
        </div>
    );
};
