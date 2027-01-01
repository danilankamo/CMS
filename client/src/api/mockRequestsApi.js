import { getMockScenario } from '../config/apiConfig.js';

const MOCK_DELAY_MS = 450;
const SLOW_LOADING_DELAY_MS = 2500;

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeHttpError(status, code, message, errors) {
  return {
    response: {
      status,
      data: {
        success: false,
        code,
        message,
        ...(errors ? { errors } : {}),
      },
    },
  };
}

function createSampleSvgBlob(title, subtitle) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500">
    <rect width="800" height="500" fill="#e8eef8"/>
    <rect x="48" y="48" width="704" height="404" rx="16" fill="#ffffff" stroke="#9aa5bd" stroke-width="2"/>
    <rect x="88" y="96" width="624" height="220" rx="12" fill="#f2f4f9"/>
    <path d="M290 250 L365 170 L435 235 L485 190 L560 250 Z" fill="#2f5597" opacity="0.85"/>
    <circle cx="345" cy="145" r="24" fill="#c77d1a" opacity="0.85"/>
    <text x="400" y="365" font-family="system-ui, sans-serif" font-size="24" font-weight="700" fill="#1f2430" text-anchor="middle">${title}</text>
    <text x="400" y="400" font-family="system-ui, sans-serif" font-size="16" fill="#5b6475" text-anchor="middle">${subtitle}</text>
  </svg>`;
  return new Blob([svg], { type: 'image/svg+xml' });
}

function createInitialMockStore() {
  const requester = {
    id: '675a0b1c2d3e4f5a6b7c8d9e',
    name: 'Abebe Bikila',
    role: 'student',
  };

  const workers = [
    {
      id: 'mock-technician-1',
      name: 'Kebede Tesfaye',
      email: 'kebede.tech@aau.edu.et',
      isActive: true,
    },
    {
      id: 'mock-technician-2',
      name: 'Sara Alem',
      email: 'sara.tech@aau.edu.et',
      isActive: true,
    },
  ];

  const photoBlobs = new Map([
    [
      '676f1a2b3c4d5e6f7a8b9c14',
      createSampleSvgBlob('Mock Attached Photo', 'Leaking sink pipe — 4 Kilo Male Dormitory'),
    ],
    [
      '676f1a2b3c4d5e6f7a8b9c13',
      createSampleSvgBlob('Mock Attached Photo', 'Flickering ceiling light — CS Lab Building'),
    ],
  ]);

  const requests = [
    {
      id: '676f1a2b3c4d5e6f7a8b9c14',
      requestId: 'REQ-2026-00014',
      title: 'Leaking pipe under washroom sink',
      description:
        'Water is continuously dripping from the drain trap beneath the second-floor washroom sink.',
      category: 'Plumbing & Water',
      location: {
        campusArea: '4 Kilo (CNCS)',
        building: '4 Kilo Male Dormitory - Block A',
        floor: '2',
        room: 'Dorm 204',
      },
      photo: {
        url: '/api/requests/676f1a2b3c4d5e6f7a8b9c14/photo',
        mimeType: 'image/jpeg',
        size: 482910,
        originalName: 'leaking-pipe.jpg',
      },
      status: 'Submitted',
      requester: requester.id,
      assignedWorker: null,
      rejectionReason: null,
      notes: [],
      statusHistory: [
        {
          oldStatus: null,
          newStatus: 'Submitted',
          changedBy: requester,
          changedAt: '2026-12-30T08:15:00.000Z',
        },
      ],
      createdAt: '2026-12-30T08:15:00.000Z',
      updatedAt: '2026-12-30T08:15:00.000Z',
    },
    {
      id: '676f1a2b3c4d5e6f7a8b9c13',
      requestId: 'REQ-2026-00013',
      title: 'Flickering fluorescent light near row 3',
      description:
        'The ceiling light fixture above row 3 flickers continuously during lab sessions.',
      category: 'Electrical & Lighting',
      location: {
        campusArea: '4 Kilo (CNCS)',
        building: 'Computer Science Lab Building',
        floor: '1',
        room: 'Lab 102',
      },
      photo: {
        url: '/api/requests/676f1a2b3c4d5e6f7a8b9c13/photo',
        mimeType: 'image/png',
        size: 315420,
        originalName: 'lab-light-fixture.png',
      },
      status: 'In Progress',
      requester: requester.id,
      assignedWorker: {
        id: 'mock-technician-1',
        name: 'Kebede Tesfaye',
      },
      rejectionReason: null,
      notes: [
        {
          id: '67701a2b3c4d5e6f7a8b9c01',
          text: 'Inspected ballast and ordered replacement LED tube.',
          author: {
            id: '675b2c3d4e5f6a7b8c9d0e1f',
            name: 'Kebede Tesfaye',
          },
          createdAt: '2026-12-29T13:40:00.000Z',
        },
      ],
      statusHistory: [
        {
          oldStatus: null,
          newStatus: 'Submitted',
          changedBy: requester,
          changedAt: '2026-12-29T09:10:00.000Z',
        },
        {
          oldStatus: 'Submitted',
          newStatus: 'Assigned',
          changedBy: {
            id: '675c11111111111111111111',
            name: 'Hanna Bekele',
            role: 'admin',
          },
          changedAt: '2026-12-29T10:30:00.000Z',
        },
        {
          oldStatus: 'Assigned',
          newStatus: 'In Progress',
          changedBy: {
            id: '675b2c3d4e5f6a7b8c9d0e1f',
            name: 'Kebede Tesfaye',
            role: 'technician',
          },
          changedAt: '2026-12-29T13:35:00.000Z',
        },
      ],
      createdAt: '2026-12-29T09:10:00.000Z',
      updatedAt: '2026-12-29T13:40:00.000Z',
    },
    {
      id: '676f1a2b3c4d5e6f7a8b9c12',
      requestId: 'REQ-2026-00012',
      title: 'Broken chair frame in reading hall',
      description: 'Two study chairs near the west window have cracked wooden backrests.',
      category: 'Furniture & Fixtures',
      location: {
        campusArea: '6 Kilo (Main Campus)',
        building: 'Kennedy Library',
        floor: '1',
      },
      photo: null,
      status: 'Rejected',
      requester: requester.id,
      assignedWorker: null,
      rejectionReason: 'Duplicate report; already logged and scheduled under REQ-2026-00009.',
      notes: [],
      statusHistory: [
        {
          oldStatus: null,
          newStatus: 'Submitted',
          changedBy: requester,
          changedAt: '2026-12-28T11:20:00.000Z',
        },
        {
          oldStatus: 'Submitted',
          newStatus: 'Rejected',
          changedBy: {
            id: '675c11111111111111111111',
            name: 'Hanna Bekele',
            role: 'admin',
          },
          changedAt: '2026-12-28T14:05:00.000Z',
        },
      ],
      createdAt: '2026-12-28T11:20:00.000Z',
      updatedAt: '2026-12-28T14:05:00.000Z',
    },
    {
      id: '676f1a2b3c4d5e6f7a8b9c11',
      requestId: 'REQ-2026-00011',
      title: 'Jammed classroom door lock',
      description: 'The cylinder lock sticks and prevents locking the room after evening classes.',
      category: 'Doors, Windows & Locks',
      location: {
        campusArea: '5 Kilo (AAiT)',
        building: 'AAiT Main Academic Block',
        floor: '3',
        room: 'Room 310',
      },
      photo: null,
      status: 'Completed',
      requester: requester.id,
      assignedWorker: {
        id: '675b2c3d4e5f6a7b8c9d0e2a',
        name: 'Dawit Tadesse',
      },
      rejectionReason: null,
      notes: [
        {
          id: '67701a2b3c4d5e6f7a8b9c02',
          text: 'Replaced worn lock cylinder and tested new keys.',
          author: {
            id: '675b2c3d4e5f6a7b8c9d0e2a',
            name: 'Dawit Tadesse',
          },
          createdAt: '2026-12-27T16:20:00.000Z',
        },
      ],
      statusHistory: [
        {
          oldStatus: null,
          newStatus: 'Submitted',
          changedBy: requester,
          changedAt: '2026-12-27T07:50:00.000Z',
        },
        {
          oldStatus: 'Submitted',
          newStatus: 'Assigned',
          changedBy: {
            id: '675c11111111111111111111',
            name: 'Hanna Bekele',
            role: 'admin',
          },
          changedAt: '2026-12-27T09:00:00.000Z',
        },
        {
          oldStatus: 'Assigned',
          newStatus: 'In Progress',
          changedBy: {
            id: '675b2c3d4e5f6a7b8c9d0e2a',
            name: 'Dawit Tadesse',
            role: 'technician',
          },
          changedAt: '2026-12-27T14:15:00.000Z',
        },
        {
          oldStatus: 'In Progress',
          newStatus: 'Completed',
          changedBy: {
            id: '675b2c3d4e5f6a7b8c9d0e2a',
            name: 'Dawit Tadesse',
            role: 'technician',
          },
          changedAt: '2026-12-27T16:25:00.000Z',
        },
      ],
      createdAt: '2026-12-27T07:50:00.000Z',
      updatedAt: '2026-12-27T16:25:00.000Z',
    },
  ];

  return {
    requester,
    requests,
    photoBlobs,
    workers,
    nextSeq: 15,
  };
}

function toSummaryItem(doc) {
  return {
    id: doc.id,
    requestId: doc.requestId,
    title: doc.title,
    category: doc.category,
    building: doc.location.building,
    campusArea: doc.location.campusArea,
    status: doc.status,
    assignedWorker: doc.assignedWorker ? { ...doc.assignedWorker } : null,
    hasPhoto: Boolean(doc.photo?.url),
    createdAt: doc.createdAt,
  };
}

function paginateItems(items, { page = 1, limit = 20 } = {}) {
  const sorted = [...items].sort((a, b) => {
    const timeDiff = new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    if (timeDiff !== 0) return timeDiff;
    return b.id.localeCompare(a.id);
  });

  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(20, Math.max(1, Number(limit) || 20));
  const total = sorted.length;
  const totalPages = total === 0 ? 0 : Math.ceil(total / safeLimit);
  const start = (safePage - 1) * safeLimit;
  const paged = sorted.slice(start, start + safeLimit);

  return {
    success: true,
    requests: paged.map(toSummaryItem),
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
}

function cloneDetail(doc) {
  return JSON.parse(JSON.stringify(doc));
}

function generateObjectIdHex(seq) {
  return `676f1a2b3c4d5e6f${String(seq).padStart(8, '0')}`;
}

export function createMockRequestsApi({
  getScenario = getMockScenario,
  delayMs = MOCK_DELAY_MS,
  slowDelayMs = SLOW_LOADING_DELAY_MS,
} = {}) {
  const store = createInitialMockStore();

  return {
    async createRequest(values) {
      const scenario = getScenario('upload');
      await wait(scenario === 'loading' ? slowDelayMs : delayMs);

      if (scenario === 'unauthorized') {
        throw makeHttpError(401, 'UNAUTHORIZED', 'Your session has expired. Please log in again.');
      }

      if (scenario === 'server-error') {
        throw makeHttpError(
          502,
          'PHOTO_STORAGE_ERROR',
          'Could not store the photo right now. Your request was not saved. Please try again.'
        );
      }

      const seq = store.nextSeq++;
      const id = generateObjectIdHex(seq);
      const year = new Date().getFullYear();
      const requestId = `REQ-${year}-${String(seq).padStart(5, '0')}`;
      const nowIso = new Date().toISOString();

      const photoFile = values.photo?.[0] ?? null;
      let photoMetadata = null;

      if (photoFile) {
        const url = `/api/requests/${id}/photo`;
        store.photoBlobs.set(id, photoFile);
        photoMetadata = {
          url,
          mimeType: photoFile.type || 'image/jpeg',
          size: photoFile.size,
          originalName: photoFile.name || 'request-photo.jpg',
        };
      }

      const floor = values.floor?.trim() ?? '';
      const room = values.room?.trim() ?? '';

      const created = {
        id,
        requestId,
        title: values.title.trim(),
        description: values.description.trim(),
        category: values.category,
        location: {
          campusArea: values.campusArea,
          building: values.building,
          ...(floor ? { floor } : {}),
          ...(room ? { room } : {}),
        },
        photo: photoMetadata,
        status: 'Submitted',
        requester: store.requester.id,
        assignedWorker: null,
        rejectionReason: null,
        notes: [],
        statusHistory: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            changedBy: store.requester,
            changedAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      store.requests.unshift(created);
      return cloneDetail(created);
    },

    async listMyRequests({ page = 1, limit = 20 } = {}) {
      const scenario = getScenario('list');
      await wait(scenario === 'loading' ? slowDelayMs : delayMs);

      if (scenario === 'unauthorized') {
        throw makeHttpError(403, 'FORBIDDEN', 'You do not have permission for this action');
      }

      if (scenario === 'server-error') {
        throw makeHttpError(500, 'INTERNAL_SERVER_ERROR', 'Unable to load requests right now.');
      }

      if (scenario === 'empty') {
        return {
          success: true,
          requests: [],
          pagination: {
            page: 1,
            limit,
            total: 0,
            totalPages: 0,
          },
        };
      }

      return paginateItems(store.requests, { page, limit });
    },

    async listAdminRequests({ page = 1, limit = 20 } = {}) {
      const scenario = getScenario('adminRequests');
      await wait(scenario === 'loading' ? slowDelayMs : delayMs);

      if (scenario === 'unauthorized') {
        throw makeHttpError(403, 'FORBIDDEN', 'You do not have permission for this action');
      }

      if (scenario === 'server-error') {
        throw makeHttpError(500, 'INTERNAL_SERVER_ERROR', 'Unable to load campus requests right now.');
      }

      if (scenario === 'empty') {
        return paginateItems([], { page: 1, limit });
      }

      return paginateItems(store.requests, { page, limit });
    },

    async listWorkerAssignedRequests({ page = 1, limit = 20, workerId = 'mock-technician-1' } = {}) {
      const scenario = getScenario('workerRequests');
      await wait(scenario === 'loading' ? slowDelayMs : delayMs);

      if (scenario === 'unauthorized') {
        throw makeHttpError(403, 'FORBIDDEN', 'You do not have permission for this action');
      }

      if (scenario === 'server-error') {
        throw makeHttpError(500, 'INTERNAL_SERVER_ERROR', 'Unable to load assigned jobs right now.');
      }

      if (scenario === 'empty') {
        return paginateItems([], { page: 1, limit });
      }

      // Include requests currently assigned to this worker (`Assigned` or `In Progress`)
      const activeAssignedStatuses = new Set(['Assigned', 'In Progress']);
      const assigned = store.requests.filter(
        (doc) =>
          doc.assignedWorker?.id === workerId &&
          activeAssignedStatuses.has(doc.status)
      );

      return paginateItems(assigned, { page, limit });
    },

    async listWorkers() {
      await wait(delayMs);
      return {
        success: true,
        workers: store.workers.map((worker) => ({ ...worker })),
      };
    },

    async getMyRequest(id) {
      const scenario = getScenario('details');
      await wait(scenario === 'loading' ? slowDelayMs : delayMs);

      if (scenario === 'unauthorized') {
        throw makeHttpError(403, 'FORBIDDEN', 'You do not have permission for this action');
      }

      if (scenario === 'server-error') {
        throw makeHttpError(500, 'INTERNAL_SERVER_ERROR', 'Unable to load request details.');
      }

      if (scenario === 'not-found') {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }

      const found = store.requests.find((item) => item.id === id);
      if (!found) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }

      return cloneDetail(found);
    },

    async fetchRequestPhoto(id) {
      await wait(200);
      const found = store.requests.find((item) => item.id === id);
      if (!found || !found.photo) {
        throw makeHttpError(404, 'NOT_FOUND', 'No photo attached to this request');
      }

      return (
        store.photoBlobs.get(id) ||
        createSampleSvgBlob(found.requestId, found.photo.originalName || 'Attached photo')
      );
    },

    async assignRequest(id, technicianId) {
      await wait(delayMs);
      const index = store.requests.findIndex((item) => item.id === id);
      if (index === -1) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }
      const worker = store.workers.find((item) => item.id === technicianId && item.isActive);
      if (!worker) {
        throw makeHttpError(400, 'WORKER_NOT_FOUND', 'Select an active maintenance worker');
      }
      const existing = store.requests[index];
      if (!['Submitted', 'Assigned'].includes(existing.status)) {
        throw makeHttpError(409, 'INVALID_STATUS_TRANSITION', 'This request cannot be assigned');
      }
      const nowIso = new Date().toISOString();
      const updated = {
        ...existing,
        status: 'Assigned',
        assignedWorker: { id: worker.id, name: worker.name },
        updatedAt: nowIso,
        statusHistory: [
          ...existing.statusHistory,
          {
            oldStatus: existing.status,
            newStatus: 'Assigned',
            changedBy: { id: 'mock-admin-1', name: 'Administrator', role: 'admin' },
            changedAt: nowIso,
          },
        ],
      };
      store.requests[index] = updated;
      return cloneDetail(updated);
    },

    async reassignRequest(id, technicianId) {
      return this.assignRequest(id, technicianId);
    },

    async rejectRequest(id, reason) {
      await wait(delayMs);
      const index = store.requests.findIndex((item) => item.id === id);
      if (index === -1) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }
      const existing = store.requests[index];
      if (!['Submitted', 'Assigned'].includes(existing.status)) {
        throw makeHttpError(409, 'INVALID_STATUS_TRANSITION', 'This request cannot be rejected');
      }
      const trimmedReason = String(reason || '').trim();
      if (trimmedReason.length < 10 || trimmedReason.length > 500) {
        throw makeHttpError(
          400,
          'VALIDATION_ERROR',
          'Rejection reason must be 10 to 500 characters',
          { reason: 'Rejection reason must be 10 to 500 characters' }
        );
      }
      const nowIso = new Date().toISOString();
      const updated = {
        ...existing,
        status: 'Rejected',
        rejectionReason: trimmedReason,
        updatedAt: nowIso,
        statusHistory: [
          ...existing.statusHistory,
          {
            oldStatus: existing.status,
            newStatus: 'Rejected',
            changedBy: { id: 'mock-admin-1', name: 'Administrator', role: 'admin' },
            changedAt: nowIso,
          },
        ],
      };
      store.requests[index] = updated;
      return cloneDetail(updated);
    },

    async updateRequestStatus(id, status, note) {
      await wait(delayMs);
      const index = store.requests.findIndex((item) => item.id === id);
      if (index === -1) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }
      const existing = store.requests[index];
      const allowed =
        (existing.status === 'Assigned' && status === 'In Progress') ||
        (existing.status === 'In Progress' && status === 'Completed');
      if (!allowed) {
        throw makeHttpError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Cannot change status from ${existing.status} to ${status}`
        );
      }
      const nowIso = new Date().toISOString();
      const updated = {
        ...existing,
        status,
        notes: note
          ? [
              ...existing.notes,
              {
                id: `mock-note-${Date.now()}`,
                text: String(note).trim(),
                author: { id: 'mock-technician-1', name: 'Kebede Tesfaye' },
                createdAt: nowIso,
              },
            ]
          : existing.notes,
        updatedAt: nowIso,
        statusHistory: [
          ...existing.statusHistory,
          {
            oldStatus: existing.status,
            newStatus: status,
            changedBy: { id: 'mock-technician-1', name: 'Kebede Tesfaye', role: 'technician' },
            changedAt: nowIso,
          },
        ],
      };
      store.requests[index] = updated;
      return cloneDetail(updated);
    },

    async editMyRequest(id, values, { removePhoto = false } = {}) {
      await wait(delayMs);

      const index = store.requests.findIndex((item) => item.id === id);
      if (index === -1) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }

      const existing = store.requests[index];
      if (existing.status !== 'Submitted') {
        throw makeHttpError(
          409,
          'INVALID_STATUS_TRANSITION',
          'Only requests with status Submitted can be edited'
        );
      }

      const newPhotoFile = values.photo?.[0] ?? null;
      let nextPhoto = existing.photo;
      if (removePhoto) {
        nextPhoto = null;
        store.photoBlobs.delete(id);
      } else if (newPhotoFile) {
        store.photoBlobs.set(id, newPhotoFile);
        nextPhoto = {
          url: `/api/requests/${id}/photo`,
          mimeType: newPhotoFile.type || 'image/jpeg',
          size: newPhotoFile.size,
          originalName: newPhotoFile.name || 'updated-photo.jpg',
        };
      }

      const floor = values.floor?.trim() ?? '';
      const room = values.room?.trim() ?? '';

      const updated = {
        ...existing,
        title: values.title.trim(),
        description: values.description.trim(),
        category: values.category,
        location: {
          campusArea: values.campusArea,
          building: values.building,
          ...(floor ? { floor } : {}),
          ...(room ? { room } : {}),
        },
        photo: nextPhoto,
        updatedAt: new Date().toISOString(),
      };

      store.requests[index] = updated;
      return cloneDetail(updated);
    },

    async cancelMyRequest(id) {
      await wait(delayMs);

      const index = store.requests.findIndex((item) => item.id === id);
      if (index === -1) {
        throw makeHttpError(404, 'NOT_FOUND', 'Request not found');
      }

      const existing = store.requests[index];
      if (existing.status === 'Cancelled') {
        throw makeHttpError(409, 'INVALID_STATUS_TRANSITION', 'Request is already cancelled');
      }
      if (existing.status !== 'Submitted') {
        throw makeHttpError(
          409,
          'INVALID_STATUS_TRANSITION',
          'Only requests with status Submitted can be cancelled'
        );
      }

      const nowIso = new Date().toISOString();
      const updated = {
        ...existing,
        status: 'Cancelled',
        statusHistory: [
          ...existing.statusHistory,
          {
            oldStatus: 'Submitted',
            newStatus: 'Cancelled',
            changedBy: store.requester,
            changedAt: nowIso,
          },
        ],
        updatedAt: nowIso,
      };

      store.requests[index] = updated;
      return cloneDetail(updated);
    },
  };
}

export const mockRequestsApi = createMockRequestsApi();
