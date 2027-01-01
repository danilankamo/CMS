export function buildCreateRequestPayload(values) {
  const floor = values.floor.trim();
  const room = values.room.trim();

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    location: {
      campusArea: values.campusArea,
      building: values.building,
      ...(floor ? { floor } : {}),
      ...(room ? { room } : {}),
    },
  };
}

export function buildCreateRequestFormData(values) {
  const payload = buildCreateRequestPayload(values);
  const formData = new FormData();

  formData.append('title', payload.title);
  formData.append('description', payload.description);
  formData.append('category', payload.category);
  formData.append('location[campusArea]', payload.location.campusArea);
  formData.append('location[building]', payload.location.building);
  if (payload.location.floor) formData.append('location[floor]', payload.location.floor);
  if (payload.location.room) formData.append('location[room]', payload.location.room);

  const photo = values.photo?.[0];
  if (photo) formData.append('photo', photo);

  return formData;
}

export function buildEditRequestPayload(values) {
  const floor = values.floor?.trim() ?? '';
  const room = values.room?.trim() ?? '';

  return {
    title: values.title.trim(),
    description: values.description.trim(),
    category: values.category,
    location: {
      campusArea: values.campusArea,
      building: values.building,
      ...(floor ? { floor } : {}),
      ...(room ? { room } : {}),
    },
  };
}

export function buildEditRequestFormData(values, { removePhoto = false } = {}) {
  const payload = buildEditRequestPayload(values);
  const formData = new FormData();

  formData.append('title', payload.title);
  formData.append('description', payload.description);
  formData.append('category', payload.category);
  formData.append('location[campusArea]', payload.location.campusArea);
  formData.append('location[building]', payload.location.building);
  if (payload.location.floor) formData.append('location[floor]', payload.location.floor);
  if (payload.location.room) formData.append('location[room]', payload.location.room);

  const photo = values.photo?.[0];
  if (photo) formData.append('photo', photo);
  if (removePhoto) formData.append('removePhoto', 'true');

  return formData;
}

export function createRequestApi(client) {
  return {
    async createRequest(values) {
      const response = values.photo?.[0]
        ? await client.post('/requests', buildCreateRequestFormData(values))
        : await client.post('/requests', buildCreateRequestPayload(values));
      const request = response.data?.request;

      if (
        response.data?.success !== true ||
        !request ||
        typeof request.requestId !== 'string' ||
        !request.requestId.trim()
      ) {
        throw new Error(
          'The server did not return a request ID. Please contact support before retrying.'
        );
      }

      return request;
    },

    async listMyRequests({ page = 1, limit = 20 } = {}) {
      const response = await client.get('/requests/mine', { params: { page, limit } });
      if (
        response.data?.success !== true ||
        !Array.isArray(response.data.requests) ||
        !response.data.pagination
      ) {
        throw new Error('The server returned an invalid requests response.');
      }
      return response.data;
    },

    async listAdminRequests({ page = 1, limit = 20 } = {}) {
      const response = await client.get('/requests', { params: { page, limit } });
      if (
        response.data?.success !== true ||
        !Array.isArray(response.data.requests) ||
        !response.data.pagination
      ) {
        throw new Error('The server returned an invalid requests response.');
      }
      return response.data;
    },

    async listWorkerAssignedRequests({ page = 1, limit = 20 } = {}) {
      const response = await client.get('/requests/assigned', { params: { page, limit } });
      if (
        response.data?.success !== true ||
        !Array.isArray(response.data.requests) ||
        !response.data.pagination
      ) {
        throw new Error('The server returned an invalid assigned requests response.');
      }
      return response.data;
    },

    async getMyRequest(id) {
      const response = await client.get(`/requests/${id}`);
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server returned an invalid request response.');
      }
      return response.data.request;
    },

    async editMyRequest(id, values, { removePhoto = false } = {}) {
      const photo = values.photo?.[0];
      const response = photo || removePhoto
        ? await client.patch(`/requests/${id}`, buildEditRequestFormData(values, { removePhoto }))
        : await client.patch(`/requests/${id}`, buildEditRequestPayload(values));

      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not return the updated request.');
      }
      return response.data.request;
    },

    async cancelMyRequest(id) {
      const response = await client.post(`/requests/${id}/cancel`);
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not confirm cancellation.');
      }
      return response.data.request;
    },

    async assignRequest(id, technicianId) {
      const response = await client.post(`/requests/${id}/assign`, { technicianId });
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not confirm the assignment.');
      }
      return response.data.request;
    },

    async reassignRequest(id, technicianId) {
      const response = await client.post(`/requests/${id}/reassign`, { technicianId });
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not confirm reassignment.');
      }
      return response.data.request;
    },

    async rejectRequest(id, reason) {
      const response = await client.post(`/requests/${id}/reject`, { reason });
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not confirm rejection.');
      }
      return response.data.request;
    },

    async updateRequestStatus(id, status, note) {
      const response = await client.patch(`/requests/${id}/status`, {
        status,
        ...(note ? { note } : {}),
      });
      if (response.data?.success !== true || !response.data.request) {
        throw new Error('The server did not confirm the status update.');
      }
      return response.data.request;
    },

    async fetchRequestPhoto(id, photoUrl) {
      const targetUrl = photoUrl || `/requests/${id}/photo`;
      const normalizedPath = targetUrl.startsWith('/api/')
        ? targetUrl.slice(4)
        : targetUrl;

      const response = await client.get(normalizedPath, { responseType: 'blob' });
      if (!(response.data instanceof Blob) || response.data.size === 0) {
        throw new Error('The attached photo could not be loaded.');
      }
      return response.data;
    },
  };
}
