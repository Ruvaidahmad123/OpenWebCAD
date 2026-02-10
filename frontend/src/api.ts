import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:5217/api', // Matches launchSettings.json profile
});

export const uploadFile = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    const response = await api.post('/files/upload', formData, {
        headers: {
            'Content-Type': 'multipart/form-data',
        },
    });
    return response.data; // { fileName: "...", url: "..." }
};

export const getSvgUrl = (fileName: string) => {
    return `http://localhost:5217/api/files/download/${fileName}`;
};
