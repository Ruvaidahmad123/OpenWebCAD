import React, { useState, useRef } from 'react';
import { uploadFile } from '../api';
import { FaCloudUploadAlt } from 'react-icons/fa';

interface FileUploadProps {
    onUploadComplete: (url: string) => void;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onUploadComplete }) => {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [dragging, setDragging] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    const processFile = async (file: File) => {
        const ext = file.name.toLowerCase();
        if (!ext.endsWith('.dwg') && !ext.endsWith('.dxf')) {
            setError('Please upload a .DWG or .DXF file.');
            return;
        }
        setUploading(true);
        setError(null);
        try {
            const result = await uploadFile(file);
            onUploadComplete(result.url);
        } catch (err: any) {
            console.error(err);
            const msg = err?.response?.data?.message || 'Upload failed. Check if the backend is running.';
            setError(msg);
        } finally {
            setUploading(false);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            processFile(e.target.files[0]);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            processFile(e.dataTransfer.files[0]);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        setDragging(true);
    };

    const handleDragLeave = () => {
        setDragging(false);
    };

    return (
        <div
            className={`upload-zone${dragging ? ' dragging' : ''}`}
            onClick={() => inputRef.current?.click()}
            onDrop={handleDrop}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
        >
            <input
                ref={inputRef}
                type="file"
                accept=".dwg,.dxf"
                onChange={handleFileChange}
                disabled={uploading}
                style={{ display: 'none' }}
            />
            {uploading ? (
                <>
                    <div className="upload-spinner" />
                    <p className="upload-text">Converting file...</p>
                </>
            ) : (
                <>
                    <div className="upload-icon"><FaCloudUploadAlt /></div>
                    <p className="upload-text">Drop a DWG or DXF file here</p>
                    <p className="upload-subtext">or click to browse</p>
                </>
            )}
            {error && <p className="upload-error">{error}</p>}
        </div>
    );
};
