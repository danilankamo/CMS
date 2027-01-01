import apiClient from './axios';
import { createRequestApi } from './requestApiCore';
import { mockRequestsApi } from './mockRequestsApi';
import { API_MOCK_FLAGS, isMockEnabled } from '../config/apiConfig';

const realRequestsApi = createRequestApi(apiClient);

if (import.meta.env?.DEV) {
  console.info('[RequestsAPI] Mode per feature:', API_MOCK_FLAGS);
}

/**
 * Single service layer for all requester maintenance-request calls.
 * Each feature (upload, list, details) switches independently via `apiConfig.js`.
 * Real API calls never fall back to mocks on failure; errors propagate to the UI.
 */
export const createRequest = (...args) =>
  isMockEnabled('upload')
    ? mockRequestsApi.createRequest(...args)
    : realRequestsApi.createRequest(...args);

export const listMyRequests = (...args) =>
  isMockEnabled('list')
    ? mockRequestsApi.listMyRequests(...args)
    : realRequestsApi.listMyRequests(...args);

export const listAdminRequests = (...args) =>
  isMockEnabled('adminRequests')
    ? mockRequestsApi.listAdminRequests(...args)
    : realRequestsApi.listAdminRequests(...args);

export const listWorkerAssignedRequests = (...args) =>
  isMockEnabled('workerRequests')
    ? mockRequestsApi.listWorkerAssignedRequests(...args)
    : realRequestsApi.listWorkerAssignedRequests(...args);

export const getMyRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.getMyRequest(...args)
    : realRequestsApi.getMyRequest(...args);

export const fetchRequestPhoto = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.fetchRequestPhoto(...args)
    : realRequestsApi.fetchRequestPhoto(...args);

export const editMyRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.editMyRequest(...args)
    : realRequestsApi.editMyRequest(...args);

export const cancelMyRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.cancelMyRequest(...args)
    : realRequestsApi.cancelMyRequest(...args);

export const assignRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.assignRequest(...args)
    : realRequestsApi.assignRequest(...args);

export const reassignRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.reassignRequest(...args)
    : realRequestsApi.reassignRequest(...args);

export const rejectRequest = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.rejectRequest(...args)
    : realRequestsApi.rejectRequest(...args);

export const updateRequestStatus = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.updateRequestStatus(...args)
    : realRequestsApi.updateRequestStatus(...args);

export const listWorkers = (...args) =>
  isMockEnabled('details')
    ? mockRequestsApi.listWorkers(...args)
    : Promise.resolve({ success: true, workers: [] });
