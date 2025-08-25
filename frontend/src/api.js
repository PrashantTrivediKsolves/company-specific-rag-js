import axios from 'axios';
const API_BASE = 'http://localhost:3001';

export const uploadPDF = (file, companyId) => {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('companyId', companyId);
  return axios.post(`${API_BASE}/upload`, formData);
};

export const askQuestion = (companyId, question) => {
  return axios.post(`${API_BASE}/ask`, { companyId, question });
};
