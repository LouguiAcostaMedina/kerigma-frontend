import { apiClient } from './apiClient';

const unwrap = (response) => response?.data ?? response;

const cleanParams = (params = {}) =>
  Object.fromEntries(Object.entries(params).filter(([, val]) => val !== '' && val !== null && val !== undefined));

export const auditService = {
  getAuditLogs: async (params = {}, signal) => {
    try {
      const response = await apiClient.get('/audit-logs', { params: cleanParams(params), signal });
      return response;
    } catch (error) {
      if (signal?.aborted) return null;
      throw error;
    }
  },

  exportPage: (params) => apiClient.downloadFile('/audit-logs/export', { params: cleanParams(params) }),

  getAuditLogById: async (id) => {
    try {
      const response = await apiClient.get(`/audit-logs/${id}`);
      return unwrap(response);
    } catch (error) {
      console.error('Error fetching audit log:', error);
      throw error;
    }
  },

  getAuditStats: async (days = 30) => {
    try {
      const response = await apiClient.get('/audit-logs/stats', { params: { days } });
      return unwrap(response);
    } catch (error) {
      console.error('Error fetching audit stats:', error);
      throw error;
    }
  },
};
