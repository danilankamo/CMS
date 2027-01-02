import mongoose from 'mongoose';
import {
  ALLOWED_STATUS_TRANSITIONS,
  BUILDING_METADATA,
  CAMPUS_AREAS,
  CATEGORIES,
  FLOOR_MAX_LENGTH,
  REJECTION_REASON_MAX_LENGTH,
  REJECTION_REASON_MIN_LENGTH,
  REQUESTER_ROLES,
  REQUEST_STATUSES,
  ROOM_MAX_LENGTH,
  TERMINAL_REQUEST_STATUSES,
  TITLE_MAX_LENGTH,
  WORKER_ALLOWED_TRANSITIONS,
} from '../constants.js';
import Counter from '../models/Counter.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';
import User from '../models/User.js';
import {
  StorageError,
  deleteRequestPhoto,
  uploadRequestPhoto,
} from '../services/photoStorage.js';

export const DESCRIPTION_MIN_LENGTH = 10;
export const DESCRIPTION_MAX_LENGTH = 1000;
export const PHOTO_UPLOAD_TIMEOUT_MS = 15000;

const OBJECT_ID_HEX_REGEX = /^[a-fA-F0-9]{24}$/;
const EDITABLE_TOP_LEVEL_FIELDS = new Set([
  'title',
  'description',
  'category',
  'location',
  'removePhoto',
]);
const EDITABLE_LOCATION_FIELDS = new Set([
  'campusArea',
  'building',
  'floor',
  'room',
]);

const STORAGE_UNAVAILABLE_CODES = new Set([
  'ETIMEDOUT',
  'ESOCKETTIMEDOUT',
  'ECONNREFUSED',
  'ECONNRESET',
  'ENOTFOUND',
  'EAI_AGAIN',
  'EHOSTUNREACH',
  'ENOSPC',
  'EACCES',
  'EPERM',
  'EROFS',
]);

function hasOwn(obj, key) {
  return Boolean(obj) && Object.prototype.hasOwnProperty.call(obj, key);
}

function logSafeError(label, error, extra = {}) {
  console.error(label, {
    ...extra,
    name: error?.name,
    code: error?.code,
    message: error?.message,
  });
}

function sendError(res, statusCode, code, message, errors) {
  return res.status(statusCode).json({
    success: false,
    code,
    message,
    ...(errors ? { errors } : {}),
  });
}

function requireActor(req, res, allowedRoles) {
  const actorId = req.user?._id ?? req.user?.id;
  if (!actorId) {
    sendError(res, 401, 'UNAUTHORIZED', 'Not authorized');
    return null;
  }

  if (req.user?.isActive === false) {
    sendError(
      res,
      403,
      'FORBIDDEN',
      'Your account has been deactivated. Contact an administrator.'
    );
    return null;
  }

  if (allowedRoles && !allowedRoles.includes(req.user?.role)) {
    sendError(res, 403, 'FORBIDDEN', 'You do not have permission for this action');
    return null;
  }

  return actorId;
}

function isValidObjectIdString(id) {
  return typeof id === 'string' && OBJECT_ID_HEX_REGEX.test(id);
}

async function loadRequestOrRespond(MaintenanceRequestModel, id, res) {
  if (!isValidObjectIdString(id)) {
    sendError(res, 400, 'INVALID_ID', 'Invalid request ID');
    return null;
  }

  const existing = await MaintenanceRequestModel.findById(id);
  if (!existing) {
    sendError(res, 404, 'NOT_FOUND', 'Request not found');
    return null;
  }

  return existing;
}

async function populateRequestDoc(doc) {
  if (!doc || typeof doc.populate !== 'function') {
    return doc;
  }

  const dbReadyState = doc.constructor?.db?.readyState;
  if (dbReadyState !== undefined && dbReadyState !== 1) {
    return doc;
  }

  await doc.populate([
    { path: 'assignedWorker', select: 'fullName' },
    { path: 'notes.author', select: 'fullName' },
    { path: 'statusHistory.changedBy', select: 'fullName role' },
  ]);
  return doc;
}

async function cleanupStoredPhoto(deletePhoto, storageKey, label) {
  if (!storageKey) {
    return;
  }

  try {
    await deletePhoto(storageKey);
  } catch (cleanupError) {
    logSafeError(label, cleanupError, { storageKey });
  }
}

function handleControllerError(error, res, next) {
  if (error instanceof StorageError) {
    return sendError(
      res,
      error.statusCode,
      error.code,
      error.message,
      error.statusCode < 500 ? { photo: error.message } : undefined
    );
  }

  if (error?.name === 'ValidationError') {
    const fieldErrors = {};
    for (const [field, err] of Object.entries(error.errors || {})) {
      fieldErrors[field] = err.message;
    }
    return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', fieldErrors);
  }

  if (error?.name === 'CastError') {
    return sendError(res, 400, 'INVALID_ID', 'Invalid request ID');
  }

  return next(error);
}

function isStorageUnavailableError(error) {
  if (STORAGE_UNAVAILABLE_CODES.has(error?.code)) {
    return true;
  }

  if (error?.name === 'TimeoutError' || error?.name === 'AbortError') {
    return true;
  }

  return /time(d\s*)?out/i.test(String(error?.message ?? ''));
}

function toStorageError(error) {
  if (error instanceof StorageError) {
    return error;
  }

  if (isStorageUnavailableError(error)) {
    return new StorageError({
      statusCode: 503,
      code: 'SERVICE_UNAVAILABLE',
      message:
        'Photo storage is temporarily unavailable. Your request was not saved. Please try again.',
      cause: error,
    });
  }

  return new StorageError({
    statusCode: 502,
    code: 'PHOTO_STORAGE_ERROR',
    message:
      'Could not store the photo right now. Your request was not saved. Please try again.',
    cause: error,
  });
}

async function uploadWithTimeout(uploadPhoto, file, options, timeoutMs, deletePhoto) {
  const uploadPromise = Promise.resolve().then(() => uploadPhoto(file, options));
  if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
    return uploadPromise;
  }

  let timerId;
  let timedOut = false;

  // Attach handlers so a late completion after timeout is cleaned up without unhandled rejections.
  uploadPromise.then(
    (stored) => {
      if (timedOut && stored?.storageKey) {
        Promise.resolve()
          .then(() => deletePhoto(stored.storageKey))
          .catch((cleanupError) => {
            logSafeError('Failed to clean up timed-out request photo:', cleanupError, {
              storageKey: stored.storageKey,
            });
          });
      }
    },
    (lateError) => {
      if (timedOut) {
        logSafeError('Timed-out photo upload later failed:', lateError);
      }
    }
  );

  const timeoutPromise = new Promise((_, reject) => {
    timerId = setTimeout(() => {
      timedOut = true;
      reject(
        new StorageError({
          statusCode: 503,
          code: 'SERVICE_UNAVAILABLE',
          message:
            'Photo storage is temporarily unavailable. Your request was not saved. Please try again.',
        })
      );
    }, timeoutMs);
  });

  try {
    return await Promise.race([uploadPromise, timeoutPromise]);
  } finally {
    clearTimeout(timerId);
  }
}

export async function generateRequestId(
  CounterModel = Counter,
  year = new Date().getFullYear()
) {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: `request-${year}` },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  return `REQ-${year}-${String(counter.seq).padStart(5, '0')}`;
}

function validateRequestFields(fields = {}) {
  const errors = {};

  const title = typeof fields.title === 'string' ? fields.title.trim() : '';
  const description =
    typeof fields.description === 'string' ? fields.description.trim() : '';
  const category = typeof fields.category === 'string' ? fields.category.trim() : '';
  const rawLocation =
    fields.location &&
    typeof fields.location === 'object' &&
    !Array.isArray(fields.location)
      ? fields.location
      : null;
  const campusArea =
    rawLocation && typeof rawLocation.campusArea === 'string'
      ? rawLocation.campusArea.trim()
      : '';
  const building =
    rawLocation && typeof rawLocation.building === 'string'
      ? rawLocation.building.trim()
      : '';
  const buildingMetadata = BUILDING_METADATA.find((item) => item.name === building);
  const floor =
    rawLocation && typeof rawLocation.floor === 'string' ? rawLocation.floor.trim() : '';
  const room =
    rawLocation && typeof rawLocation.room === 'string' ? rawLocation.room.trim() : '';

  if (!title) {
    errors.title = 'Title is required';
  } else if (title.length > TITLE_MAX_LENGTH) {
    errors.title = `Title must be ${TITLE_MAX_LENGTH} characters or fewer`;
  }

  if (!description) {
    errors.description = 'Description is required';
  } else if (description.length < DESCRIPTION_MIN_LENGTH) {
    errors.description = `Description must be at least ${DESCRIPTION_MIN_LENGTH} characters`;
  } else if (description.length > DESCRIPTION_MAX_LENGTH) {
    errors.description = `Description must be at most ${DESCRIPTION_MAX_LENGTH} characters`;
  }

  if (!category) {
    errors.category = 'Category is required';
  } else if (!CATEGORIES.includes(category)) {
    errors.category = 'Category must be one of the supported values';
  }

  if (!campusArea) {
    errors['location.campusArea'] = 'Campus area is required';
  } else if (!CAMPUS_AREAS.includes(campusArea)) {
    errors['location.campusArea'] = 'Campus area must be one of the supported values';
  }

  if (!building) {
    errors['location.building'] = 'Building is required';
  } else if (!buildingMetadata) {
    errors['location.building'] = 'Building must be one of the supported values';
  } else if (buildingMetadata.campusArea !== campusArea) {
    errors['location.building'] = 'Building must be in the selected campus area';
  }

  if (rawLocation?.floor !== undefined && rawLocation.floor !== null) {
    if (typeof rawLocation.floor !== 'string') {
      errors['location.floor'] = 'Floor must be a string';
    } else if (floor.length > FLOOR_MAX_LENGTH) {
      errors['location.floor'] = `Floor must be ${FLOOR_MAX_LENGTH} characters or fewer`;
    }
  }

  if (rawLocation?.room !== undefined && rawLocation.room !== null) {
    if (typeof rawLocation.room !== 'string') {
      errors['location.room'] = 'Room must be a string';
    } else if (room.length > ROOM_MAX_LENGTH) {
      errors['location.room'] = `Room or dorm number must be ${ROOM_MAX_LENGTH} characters or fewer`;
    }
  }

  if (buildingMetadata?.isDormitory) {
    if (!floor) {
      errors['location.floor'] = 'Floor is required for dormitories';
    }
    if (!room) {
      errors['location.room'] = 'Room or dorm number is required for dormitories';
    }
  }

  const location = { campusArea, building };
  if (floor) {
    location.floor = floor;
  }
  if (room) {
    location.room = room;
  }

  return {
    errors,
    data: {
      title,
      description,
      category,
      location,
    },
  };
}

export function validateCreateRequest(body = {}) {
  return validateRequestFields(body);
}

export function validateUpdateRequest(body = {}, existing = {}, { hasFile = false } = {}) {
  const errors = {};

  if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body))) {
    return {
      errors: { body: 'Invalid request payload' },
      emptyUpdate: false,
      removePhoto: false,
      data: null,
    };
  }

  for (const key of Object.keys(body)) {
    if (EDITABLE_TOP_LEVEL_FIELDS.has(key)) {
      continue;
    }

    if (key === 'photo') {
      const photoVal = body.photo;
      if (photoVal && typeof photoVal === 'object' && !Array.isArray(photoVal)) {
        const nestedKeys = Object.keys(photoVal);
        if (nestedKeys.length > 0) {
          for (const subKey of nestedKeys) {
            errors[`photo.${subKey}`] = 'Photo metadata cannot be modified directly';
          }
          continue;
        }
      }
      errors.photo = 'Photo must be uploaded as a file';
      continue;
    }

    if (key === 'status') {
      errors.status = 'Status cannot be modified via this endpoint';
      continue;
    }

    errors[key] = `${key} cannot be modified via this endpoint`;
  }

  const hasLocationProp = hasOwn(body, 'location');
  let patchLocation = {};
  if (hasLocationProp) {
    if (
      !body.location ||
      typeof body.location !== 'object' ||
      Array.isArray(body.location)
    ) {
      errors.location = 'Location must be an object';
    } else {
      patchLocation = body.location;
      for (const subKey of Object.keys(patchLocation)) {
        if (!EDITABLE_LOCATION_FIELDS.has(subKey)) {
          errors[`location.${subKey}`] = `location.${subKey} cannot be modified via this endpoint`;
        }
      }
    }
  }

  let removePhoto = false;
  if (hasOwn(body, 'removePhoto') && body.removePhoto !== undefined) {
    if (body.removePhoto === true || body.removePhoto === 'true') {
      removePhoto = true;
    } else if (body.removePhoto === false || body.removePhoto === 'false') {
      removePhoto = false;
    } else {
      errors.removePhoto = 'removePhoto must be a boolean';
    }
  }

  if (hasFile && removePhoto) {
    errors.photo = 'Cannot upload and remove a photo in the same request';
  }

  const hasTitle = hasOwn(body, 'title');
  const hasDescription = hasOwn(body, 'description');
  const hasCategory = hasOwn(body, 'category');
  const hasLocationFields =
    hasLocationProp &&
    !errors.location &&
    Object.keys(patchLocation).some((key) => EDITABLE_LOCATION_FIELDS.has(key));
  const hasAnyUpdate =
    hasTitle || hasDescription || hasCategory || hasLocationFields || hasFile || removePhoto;

  if (!hasAnyUpdate && Object.keys(errors).length === 0) {
    return {
      errors: {},
      emptyUpdate: true,
      removePhoto: false,
      data: null,
    };
  }

  const existingLocation = existing.location ?? {};
  const mergedLocation = {
    campusArea: hasOwn(patchLocation, 'campusArea')
      ? patchLocation.campusArea
      : existingLocation.campusArea,
    building: hasOwn(patchLocation, 'building')
      ? patchLocation.building
      : existingLocation.building,
    floor: hasOwn(patchLocation, 'floor')
      ? patchLocation.floor === null
        ? ''
        : patchLocation.floor
      : existingLocation.floor,
    room: hasOwn(patchLocation, 'room')
      ? patchLocation.room === null
        ? ''
        : patchLocation.room
      : existingLocation.room,
  };

  const mergedValidation = validateRequestFields({
    title: hasTitle ? body.title : existing.title,
    description: hasDescription ? body.description : existing.description,
    category: hasCategory ? body.category : existing.category,
    location: mergedLocation,
  });

  return {
    errors: { ...mergedValidation.errors, ...errors },
    emptyUpdate: false,
    removePhoto,
    data: mergedValidation.data,
  };
}

export function validateRejection(body = {}) {
  const errors = {};

  if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body))) {
    return {
      errors: { rejectionReason: 'Rejection reason is required' },
      data: { rejectionReason: '' },
    };
  }

  for (const key of Object.keys(body)) {
    if (key !== 'rejectionReason' && key !== 'reason') {
      errors[key] = `${key} cannot be modified via this endpoint`;
    }
  }

  const hasRejectionReason = hasOwn(body, 'rejectionReason');
  const hasReason = hasOwn(body, 'reason');

  let rawReason;
  if (hasRejectionReason && hasReason) {
    if (typeof body.rejectionReason !== 'string' || typeof body.reason !== 'string') {
      errors.rejectionReason = 'Rejection reason must be a string';
    } else if (body.rejectionReason.trim() !== body.reason.trim()) {
      errors.rejectionReason =
        'Provide either rejectionReason or reason, not conflicting values';
    } else {
      rawReason = body.rejectionReason;
    }
  } else {
    rawReason = hasRejectionReason ? body.rejectionReason : body.reason;
  }

  let rejectionReason = '';
  if (!errors.rejectionReason) {
    if (rawReason === undefined || rawReason === null) {
      errors.rejectionReason = 'Rejection reason is required';
    } else if (typeof rawReason !== 'string') {
      errors.rejectionReason = 'Rejection reason must be a string';
    } else {
      rejectionReason = rawReason.trim();
      if (!rejectionReason) {
        errors.rejectionReason = 'Rejection reason is required';
      } else if (rejectionReason.length < REJECTION_REASON_MIN_LENGTH) {
        errors.rejectionReason = `Rejection reason must be at least ${REJECTION_REASON_MIN_LENGTH} characters`;
      } else if (rejectionReason.length > REJECTION_REASON_MAX_LENGTH) {
        errors.rejectionReason = `Rejection reason must be ${REJECTION_REASON_MAX_LENGTH} characters or fewer`;
      }
    }
  }

  return {
    errors,
    data: { rejectionReason },
  };
}

export function validateWorkerStatusUpdate(body = {}) {
  const errors = {};

  if (body !== undefined && (body === null || typeof body !== 'object' || Array.isArray(body))) {
    return {
      errors: { status: 'Status is required' },
      data: { status: '' },
    };
  }

  for (const key of Object.keys(body)) {
    if (key !== 'status') {
      errors[key] = `${key} cannot be modified via this endpoint`;
    }
  }

  const rawStatus = body.status;
  let status = '';
  if (rawStatus === undefined || rawStatus === null) {
    errors.status = 'Status is required';
  } else if (typeof rawStatus !== 'string') {
    errors.status = 'Status must be a string';
  } else {
    status = rawStatus.trim();
    if (!status) {
      errors.status = 'Status is required';
    } else if (!REQUEST_STATUSES.includes(status)) {
      errors.status = 'Status must be one of the supported values';
    }
  }

  return {
    errors,
    data: { status },
  };
}

export function validateStatusTransition(currentStatus, targetStatus, actorRole) {
  if (!REQUEST_STATUSES.includes(currentStatus) || !REQUEST_STATUSES.includes(targetStatus)) {
    return {
      allowed: false,
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Status must be one of the supported values',
    };
  }

  if (TERMINAL_REQUEST_STATUSES.includes(currentStatus)) {
    if (currentStatus === 'Cancelled' && targetStatus === 'Cancelled') {
      return {
        allowed: false,
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Request is already cancelled',
      };
    }
    if (currentStatus === 'Rejected' && targetStatus === 'Rejected') {
      return {
        allowed: false,
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: 'Request is already rejected',
      };
    }
    return {
      allowed: false,
      statusCode: 409,
      code: 'INVALID_STATUS_TRANSITION',
      message: `Cannot change status of a ${currentStatus} request`,
    };
  }

  if (actorRole === 'technician') {
    if (WORKER_ALLOWED_TRANSITIONS[currentStatus] === targetStatus) {
      return { allowed: true };
    }

    if (currentStatus === targetStatus) {
      return {
        allowed: false,
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Request is already ${currentStatus}`,
      };
    }

    if (currentStatus === 'Assigned' && targetStatus === 'Completed') {
      return {
        allowed: false,
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message:
          'Cannot transition from Assigned to Completed; request must move to In Progress first',
      };
    }

    return {
      allowed: false,
      statusCode: 409,
      code: 'INVALID_STATUS_TRANSITION',
      message: `Invalid status transition from ${currentStatus} to ${targetStatus}`,
    };
  }

  const transitionRoles = ALLOWED_STATUS_TRANSITIONS[currentStatus]?.[targetStatus];
  if (!transitionRoles) {
    if (currentStatus === targetStatus) {
      return {
        allowed: false,
        statusCode: 409,
        code: 'INVALID_STATUS_TRANSITION',
        message: `Request is already ${currentStatus}`,
      };
    }
    return {
      allowed: false,
      statusCode: 409,
      code: 'INVALID_STATUS_TRANSITION',
      message: `Invalid status transition from ${currentStatus} to ${targetStatus}`,
    };
  }

  if (actorRole && !transitionRoles.includes(actorRole)) {
    return {
      allowed: false,
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'You do not have permission for this action',
    };
  }

  return { allowed: true };
}

export function formatPhoto(photo, requestDocId) {
  if (!photo) {
    return null;
  }

  const fallbackUrl = requestDocId ? `/api/requests/${requestDocId}/photo` : null;

  return {
    url: photo.url || fallbackUrl,
    mimeType: photo.mimeType,
    size: photo.size,
    originalName: photo.originalName,
  };
}

function isObjectIdValue(value) {
  return (
    value instanceof mongoose.Types.ObjectId ||
    typeof value?.toHexString === 'function'
  );
}

function getIdString(value) {
  if (!value) {
    return null;
  }
  if (isObjectIdValue(value)) {
    return String(value);
  }
  if (typeof value === 'object' && (value._id || value.id)) {
    return getIdString(value._id ?? value.id);
  }
  return String(value);
}

function formatUserSummary(user, { includeRole = false } = {}) {
  if (!user) {
    return null;
  }

  if (typeof user === 'object' && !isObjectIdValue(user) && (user._id || user.id)) {
    const name = user.fullName ?? user.name ?? null;
    return {
      id: getIdString(user._id ?? user.id),
      ...(name !== null ? { name } : {}),
      ...(includeRole && user.role ? { role: user.role } : {}),
    };
  }

  return { id: String(user) };
}

export function formatRequest(doc) {
  const assignedWorker = doc.assignedWorker
    ? (() => {
        const summary = formatUserSummary(doc.assignedWorker);
        return {
          id: summary.id,
          name: summary.name ?? null,
        };
      })()
    : null;

  const notes = Array.isArray(doc.notes)
    ? doc.notes.map((note) => ({
        ...(note._id || note.id ? { id: String(note._id ?? note.id) } : {}),
        text: note.text,
        author: formatUserSummary(note.author),
        createdAt: note.createdAt,
      }))
    : [];

  const statusHistory = Array.isArray(doc.statusHistory)
    ? doc.statusHistory.map((entry) => ({
        oldStatus: entry.oldStatus ?? null,
        newStatus: entry.newStatus,
        changedBy: formatUserSummary(entry.changedBy, { includeRole: true }),
        changedAt: entry.changedAt,
      }))
    : [];

  return {
    id: String(doc._id),
    requestId: doc.requestId,
    title: doc.title ?? '',
    description: doc.description,
    category: doc.category,
    location: {
      ...(doc.location.campusArea ? { campusArea: doc.location.campusArea } : {}),
      building: doc.location.building,
      ...(doc.location.floor ? { floor: doc.location.floor } : {}),
      ...(doc.location.room ? { room: doc.location.room } : {}),
    },
    photo: formatPhoto(doc.photo, doc._id),
    status: doc.status,
    requester: getIdString(doc.requester),
    assignedWorker,
    rejectionReason: doc.rejectionReason ?? null,
    notes,
    statusHistory,
    createdAt: doc.createdAt,
    ...(doc.updatedAt ? { updatedAt: doc.updatedAt } : {}),
  };
}

export function formatMyRequest(doc) {
  return {
    id: String(doc._id),
    requestId: doc.requestId,
    title: doc.title,
    category: doc.category,
    building: doc.location?.building,
    status: doc.status,
    submittedAt: doc.createdAt,
    createdAt: doc.createdAt,
  };
}

async function uploadPhotoWithHandling(
  uploadPhoto,
  file,
  requestId,
  uploadTimeoutMs,
  deletePhoto
) {
  let stored;
  try {
    stored = await uploadWithTimeout(
      uploadPhoto,
      file,
      { requestId: String(requestId) },
      uploadTimeoutMs,
      deletePhoto
    );
  } catch (storageError) {
    logSafeError('Request photo upload failed:', storageError);
    throw toStorageError(storageError);
  }

  if (!stored || !stored.storageKey) {
    throw new StorageError();
  }

  return {
    uploadedPhoto: stored,
    photoMetadata: {
      ...stored,
      url: stored.url || `/api/requests/${requestId}/photo`,
    },
  };
}

function isSupportedPatchContentType(req) {
  const contentType = req.headers?.['content-type'];
  if (typeof contentType !== 'string' || !contentType.trim()) {
    return true;
  }

  const normalized = contentType.toLowerCase();
  return (
    normalized.startsWith('application/json') ||
    normalized.startsWith('multipart/form-data')
  );
}

export function createRequestHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  CounterModel = Counter,
  generateId = generateRequestId,
  generateDocId = () => new mongoose.Types.ObjectId(),
  uploadPhoto = uploadRequestPhoto,
  deletePhoto = deleteRequestPhoto,
  uploadTimeoutMs = PHOTO_UPLOAD_TIMEOUT_MS,
  now = () => new Date(),
} = {}) {
  return async function createRequest(req, res, next) {
    let uploadedPhoto = null;
    let requestSaved = false;

    try {
      const { errors, data } = validateCreateRequest(req.body);

      if (Object.keys(errors).length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', errors);
      }

      const requesterId = req.user?._id ?? req.user?.id;
      if (!requesterId) {
        return sendError(res, 401, 'UNAUTHORIZED', 'Not authorized');
      }

      let docId;
      let photoMetadata = null;

      if (req.file) {
        docId = generateDocId();
        const uploaded = await uploadPhotoWithHandling(
          uploadPhoto,
          req.file,
          docId,
          uploadTimeoutMs,
          deletePhoto
        );
        uploadedPhoto = uploaded.uploadedPhoto;
        photoMetadata = uploaded.photoMetadata;
      }

      const requestId = await generateId(CounterModel);

      const created = await MaintenanceRequestModel.create({
        ...(docId ? { _id: docId } : {}),
        requestId,
        title: data.title,
        description: data.description,
        category: data.category,
        location: data.location,
        photo: photoMetadata,
        statusHistory: [
          {
            oldStatus: null,
            newStatus: 'Submitted',
            changedBy: requesterId,
            changedAt: now(),
          },
        ],
        requester: requesterId,
      });
      requestSaved = true;

      await populateRequestDoc(created);

      return res.status(201).json({
        success: true,
        request: formatRequest(created),
      });
    } catch (error) {
      if (uploadedPhoto?.storageKey && !requestSaved) {
        await cleanupStoredPhoto(
          deletePhoto,
          uploadedPhoto.storageKey,
          'Failed to clean up orphaned request photo:'
        );
      }

      return handleControllerError(error, res, next);
    }
  };
}

export function updateRequestHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  uploadPhoto = uploadRequestPhoto,
  deletePhoto = deleteRequestPhoto,
  uploadTimeoutMs = PHOTO_UPLOAD_TIMEOUT_MS,
} = {}) {
  return async function updateRequest(req, res, next) {
    let uploadedPhoto = null;
    let requestSaved = false;

    try {
      const actorId = requireActor(req, res, REQUESTER_ROLES);
      if (!actorId) {
        return;
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      if (getIdString(existing.requester) !== String(actorId)) {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission for this action'
        );
      }

      if (existing.status !== 'Submitted') {
        return sendError(
          res,
          409,
          'INVALID_STATUS_TRANSITION',
          'Only requests with status Submitted can be edited'
        );
      }

      if (!isSupportedPatchContentType(req)) {
        return sendError(
          res,
          415,
          'UNSUPPORTED_MEDIA_TYPE',
          'Unsupported Content-Type. Use multipart/form-data or application/json.'
        );
      }

      const { errors, emptyUpdate, removePhoto, data } = validateUpdateRequest(
        req.body,
        existing,
        { hasFile: Boolean(req.file) }
      );

      if (Object.keys(errors).length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', errors);
      }

      if (emptyUpdate) {
        return sendError(
          res,
          400,
          'VALIDATION_ERROR',
          'Provide at least one field to update'
        );
      }

      const oldStorageKey = existing.photo?.storageKey ?? null;
      const updateFields = {
        title: data.title,
        description: data.description,
        category: data.category,
        location: data.location,
      };

      if (req.file) {
        const uploaded = await uploadPhotoWithHandling(
          uploadPhoto,
          req.file,
          existing._id,
          uploadTimeoutMs,
          deletePhoto
        );
        uploadedPhoto = uploaded.uploadedPhoto;
        updateFields.photo = uploaded.photoMetadata;
      } else if (removePhoto) {
        updateFields.photo = null;
      }

      const updated = await MaintenanceRequestModel.findOneAndUpdate(
        { _id: req.params.id, requester: actorId, status: 'Submitted' },
        { $set: updateFields },
        { new: true, runValidators: true }
      );

      if (!updated) {
        if (uploadedPhoto?.storageKey) {
          await cleanupStoredPhoto(
            deletePhoto,
            uploadedPhoto.storageKey,
            'Failed to clean up orphaned replacement photo:'
          );
        }
        return sendError(
          res,
          409,
          'INVALID_STATUS_TRANSITION',
          'Only requests with status Submitted can be edited'
        );
      }

      requestSaved = true;

      if (
        (uploadedPhoto || removePhoto) &&
        oldStorageKey &&
        oldStorageKey !== uploadedPhoto?.storageKey
      ) {
        await cleanupStoredPhoto(
          deletePhoto,
          oldStorageKey,
          'Failed to clean up replaced request photo:'
        );
      }

      await populateRequestDoc(updated);

      return res.status(200).json({
        success: true,
        request: formatRequest(updated),
      });
    } catch (error) {
      if (uploadedPhoto?.storageKey && !requestSaved) {
        await cleanupStoredPhoto(
          deletePhoto,
          uploadedPhoto.storageKey,
          'Failed to clean up orphaned replacement photo:'
        );
      }

      return handleControllerError(error, res, next);
    }
  };
}

function getSubmittedTransitionMessage(status, targetStatus, actionVerb) {
  return status === targetStatus
    ? `Request is already ${targetStatus.toLowerCase()}`
    : `Only requests with status Submitted can be ${actionVerb}`;
}

export function cancelRequestHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  now = () => new Date(),
} = {}) {
  return async function cancelRequest(req, res, next) {
    try {
      const actorId = requireActor(req, res, REQUESTER_ROLES);
      if (!actorId) {
        return;
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      if (getIdString(existing.requester) !== String(actorId)) {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission for this action'
        );
      }

      const transition = validateStatusTransition(
        existing.status,
        'Cancelled',
        req.user?.role
      );
      if (!transition.allowed) {
        return sendError(
          res,
          transition.statusCode,
          transition.code,
          getSubmittedTransitionMessage(existing.status, 'Cancelled', 'cancelled')
        );
      }

      const updated = await MaintenanceRequestModel.findOneAndUpdate(
        { _id: req.params.id, requester: actorId, status: 'Submitted' },
        {
          $set: { status: 'Cancelled' },
          $push: {
            statusHistory: {
              oldStatus: 'Submitted',
              newStatus: 'Cancelled',
              changedBy: actorId,
              changedAt: now(),
            },
          },
        },
        { new: true, runValidators: true }
      );

      if (!updated) {
        const latest = await MaintenanceRequestModel.findById(req.params.id);
        return sendError(
          res,
          409,
          'INVALID_STATUS_TRANSITION',
          getSubmittedTransitionMessage(latest?.status, 'Cancelled', 'cancelled')
        );
      }

      await populateRequestDoc(updated);

      return res.status(200).json({
        success: true,
        request: formatRequest(updated),
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export function rejectRequestHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  now = () => new Date(),
} = {}) {
  return async function rejectRequest(req, res, next) {
    try {
      const actorId = requireActor(req, res, ['admin']);
      if (!actorId) {
        return;
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      const transition = validateStatusTransition(
        existing.status,
        'Rejected',
        req.user?.role
      );
      if (!transition.allowed) {
        return sendError(
          res,
          transition.statusCode,
          transition.code,
          getSubmittedTransitionMessage(existing.status, 'Rejected', 'rejected')
        );
      }

      const { errors, data } = validateRejection(req.body);
      if (Object.keys(errors).length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', errors);
      }

      const updated = await MaintenanceRequestModel.findOneAndUpdate(
        { _id: req.params.id, status: 'Submitted' },
        {
          $set: {
            status: 'Rejected',
            rejectionReason: data.rejectionReason,
          },
          $push: {
            statusHistory: {
              oldStatus: 'Submitted',
              newStatus: 'Rejected',
              changedBy: actorId,
              changedAt: now(),
            },
          },
        },
        { new: true, runValidators: true }
      );

      if (!updated) {
        const latest = await MaintenanceRequestModel.findById(req.params.id);
        return sendError(
          res,
          409,
          'INVALID_STATUS_TRANSITION',
          getSubmittedTransitionMessage(latest?.status, 'Rejected', 'rejected')
        );
      }

      await populateRequestDoc(updated);

      return res.status(200).json({
        success: true,
        request: formatRequest(updated),
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export function updateRequestStatusHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  now = () => new Date(),
} = {}) {
  return async function updateRequestStatus(req, res, next) {
    try {
      const actorId = requireActor(req, res, ['technician']);
      if (!actorId) {
        return;
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      if (getIdString(existing.assignedWorker) !== String(actorId)) {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission for this action'
        );
      }

      const { errors, data } = validateWorkerStatusUpdate(req.body);
      if (Object.keys(errors).length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', errors);
      }

      const transition = validateStatusTransition(
        existing.status,
        data.status,
        req.user?.role
      );
      if (!transition.allowed) {
        return sendError(res, transition.statusCode, transition.code, transition.message);
      }

      const updated = await MaintenanceRequestModel.findOneAndUpdate(
        {
          _id: req.params.id,
          assignedWorker: actorId,
          status: existing.status,
        },
        {
          $set: { status: data.status },
          $push: {
            statusHistory: {
              oldStatus: existing.status,
              newStatus: data.status,
              changedBy: actorId,
              changedAt: now(),
            },
          },
        },
        { new: true, runValidators: true }
      );

      if (!updated) {
        const latest = await MaintenanceRequestModel.findById(req.params.id);
        if (!latest) {
          return sendError(res, 404, 'NOT_FOUND', 'Request not found');
        }
        if (getIdString(latest.assignedWorker) !== String(actorId)) {
          return sendError(
            res,
            403,
            'FORBIDDEN',
            'You do not have permission for this action'
          );
        }
        const concurrentTransition = validateStatusTransition(
          latest.status,
          data.status,
          req.user?.role
        );
        return sendError(
          res,
          concurrentTransition.statusCode || 409,
          concurrentTransition.code || 'INVALID_STATUS_TRANSITION',
          concurrentTransition.message ||
            `Invalid status transition from ${latest.status} to ${data.status}`
        );
      }

      await populateRequestDoc(updated);

      return res.status(200).json({
        success: true,
        request: formatRequest(updated),
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export const createRequest = createRequestHandler();
export const updateRequest = updateRequestHandler();
export const cancelRequest = cancelRequestHandler();
export const rejectRequest = rejectRequestHandler();
export const updateRequestStatus = updateRequestStatusHandler();

function parsePositiveInteger(value) {
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    return null;
  }

  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed >= 1 ? parsed : null;
}

export function createGetMyRequestsHandler({
  MaintenanceRequestModel = MaintenanceRequest,
} = {}) {
  return async function getMyRequests(req, res, next) {
    try {
      const requesterId = requireActor(req, res, ['student', 'staff']);
      if (!requesterId) {
        return;
      }

      const page = req.query?.page === undefined
        ? 1
        : parsePositiveInteger(req.query.page);
      const limit = req.query?.limit === undefined
        ? 20
        : parsePositiveInteger(req.query.limit);
      const errors = {};

      if (page === null) {
        errors.page = 'Page must be a positive integer';
      }
      if (limit === null || limit > 20) {
        errors.limit = 'Limit must be an integer between 1 and 20';
      }
      if (
        page !== null &&
        limit !== null &&
        !Number.isSafeInteger((page - 1) * limit)
      ) {
        errors.page = 'Page is too large';
      }
      if (Object.keys(errors).length > 0) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'Validation failed', errors);
      }

      const query = MaintenanceRequestModel.find({ requester: requesterId })
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
      const docs = await query;
      const total =
        typeof MaintenanceRequestModel.countDocuments === 'function'
          ? await MaintenanceRequestModel.countDocuments({ requester: requesterId })
          : (docs || []).length;
      const totalPages = Math.ceil(total / limit);

      return res.status(200).json({
        success: true,
        requests: (docs || []).map(formatMyRequest),
        pagination: {
          page,
          limit,
          total,
          totalPages,
        },
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export function createGetRequestDetailHandler({
  MaintenanceRequestModel = MaintenanceRequest,
} = {}) {
  return async function getRequestDetail(req, res, next) {
    try {
      const actorId = requireActor(req, res);
      if (!actorId) {
        return;
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      const ownerId = getIdString(existing.requester);
      const workerId = getIdString(existing.assignedWorker);
      const role = req.user?.role;
      if (role !== 'admin' && ownerId !== String(actorId) && workerId !== String(actorId)) {
        return sendError(
          res,
          403,
          'FORBIDDEN',
          'You do not have permission for this action'
        );
      }

      await populateRequestDoc(existing);
      return res.status(200).json({
        success: true,
        request: formatRequest(existing),
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export function createAssignmentHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  UserModel = User,
  reassign = false,
  now = () => new Date(),
} = {}) {
  return async function assignRequest(req, res, next) {
    try {
      const actorId = requireActor(req, res, ['admin']);
      if (!actorId) {
        return;
      }

      const workerId =
        req.body?.workerId ??
        req.body?.assignedWorker ??
        req.body?.technicianId;
      if (!workerId) {
        return sendError(res, 400, 'VALIDATION_ERROR', 'workerId is required');
      }

      const existing = await loadRequestOrRespond(
        MaintenanceRequestModel,
        req.params?.id,
        res
      );
      if (!existing) {
        return;
      }

      const allowedStatuses = reassign
        ? ['Assigned', 'In Progress']
        : ['Submitted'];
      if (!allowedStatuses.includes(existing.status)) {
        return sendError(
          res,
          409,
          'INVALID_STATUS_TRANSITION',
          reassign
            ? 'Only Assigned or In Progress requests can be reassigned'
            : 'Only Submitted requests can be assigned'
        );
      }

      if (!reassign && getIdString(existing.assignedWorker)) {
        return sendError(res, 409, 'INVALID_STATUS_TRANSITION', 'Request is already assigned');
      }

      const worker = await UserModel.findById(workerId);
      if (!worker || worker.role !== 'technician' || worker.isActive === false) {
        return sendError(
          res,
          400,
          'INVALID_WORKER',
          'workerId must reference an active maintenance worker'
        );
      }

      const previousWorker = getIdString(existing.assignedWorker);
      if (reassign && previousWorker === String(worker._id)) {
        return sendError(
          res,
          409,
          'INVALID_WORKER',
          'A request cannot be reassigned to the same worker'
        );
      }

      const changedAt = now();
      const oldStatus = existing.status;
      const assignmentHistory = (existing.assignmentHistory || []).map((entry) => {
        const plainEntry = typeof entry.toObject === 'function'
          ? entry.toObject()
          : { ...entry };
        return { ...plainEntry, isCurrent: false };
      });
      assignmentHistory.push({
        previousWorker: previousWorker ? existing.assignedWorker : null,
        worker: worker._id,
        assignedBy: actorId,
        assignedAt: changedAt,
        isCurrent: true,
      });

      const updated = await MaintenanceRequestModel.findOneAndUpdate(
        {
          _id: req.params.id,
          status: existing.status,
          ...(reassign ? { assignedWorker: existing.assignedWorker } : {}),
        },
        {
          $set: {
            assignedWorker: worker._id,
            status: 'Assigned',
            assignmentHistory,
          },
          $push: {
            statusHistory: {
              oldStatus,
              newStatus: 'Assigned',
              changedBy: actorId,
              changedAt,
            },
          },
        },
        { new: true, runValidators: true }
      );

      if (!updated) {
        return sendError(
          res,
          409,
          'CONCURRENT_UPDATE',
          'The request changed before it could be assigned'
        );
      }

      await populateRequestDoc(updated);
      return res.status(200).json({
        success: true,
        message: reassign
          ? 'Request reassigned successfully'
          : 'Request assigned successfully',
        request: formatRequest(updated),
      });
    } catch (error) {
      return handleControllerError(error, res, next);
    }
  };
}

export const getMyRequests = createGetMyRequestsHandler();
export const getRequestDetail = createGetRequestDetailHandler();
export const assignRequest = createAssignmentHandler();
export const reassignRequest = createAssignmentHandler({ reassign: true });
