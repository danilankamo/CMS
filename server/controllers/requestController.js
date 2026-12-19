import { CATEGORIES, BUILDINGS } from '../constants.js';
import Counter from '../models/Counter.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';

export const DESCRIPTION_MIN_LENGTH = 10;
export const DESCRIPTION_MAX_LENGTH = 1000;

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

export function validateCreateRequest(body = {}) {
  const errors = {};

  const description =
    typeof body.description === 'string' ? body.description.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const rawLocation =
    body.location && typeof body.location === 'object' && !Array.isArray(body.location)
      ? body.location
      : null;
  const building =
    rawLocation && typeof rawLocation.building === 'string'
      ? rawLocation.building.trim()
      : '';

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

  if (!building) {
    errors['location.building'] = 'Building is required';
  } else if (!BUILDINGS.includes(building)) {
    errors['location.building'] = 'Building must be one of the supported values';
  }

  let room;
  if (rawLocation && rawLocation.room !== undefined && rawLocation.room !== null) {
    if (typeof rawLocation.room !== 'string') {
      errors['location.room'] = 'Room must be a string';
    } else {
      const trimmedRoom = rawLocation.room.trim();
      if (trimmedRoom) {
        room = trimmedRoom;
      }
    }
  }

  const location = { building };
  if (room) {
    location.room = room;
  }

  return {
    errors,
    data: {
      description,
      category,
      location,
    },
  };
}

export function formatRequest(doc) {
  return {
    id: String(doc._id),
    requestId: doc.requestId,
    description: doc.description,
    category: doc.category,
    location: {
      building: doc.location.building,
      ...(doc.location.room ? { room: doc.location.room } : {}),
    },
    status: doc.status,
    requester: String(doc.requester),
    createdAt: doc.createdAt,
  };
}

export function createRequestHandler({
  MaintenanceRequestModel = MaintenanceRequest,
  CounterModel = Counter,
  generateId = generateRequestId,
} = {}) {
  return async function createRequest(req, res, next) {
    try {
      const { errors, data } = validateCreateRequest(req.body);

      if (Object.keys(errors).length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors,
        });
      }

      const requesterId = req.user?._id ?? req.user?.id;
      if (!requesterId) {
        return res.status(401).json({
          success: false,
          message: 'Not authorized',
        });
      }

      const requestId = await generateId(CounterModel);

      const created = await MaintenanceRequestModel.create({
        requestId,
        description: data.description,
        category: data.category,
        location: data.location,
        requester: requesterId,
      });

      return res.status(201).json({
        success: true,
        request: formatRequest(created),
      });
    } catch (error) {
      if (error?.name === 'ValidationError') {
        const fieldErrors = {};
        for (const [field, err] of Object.entries(error.errors || {})) {
          fieldErrors[field] = err.message;
        }
        return res.status(400).json({
          success: false,
          message: 'Validation failed',
          errors: fieldErrors,
        });
      }

      return next(error);
    }
  };
}

export const createRequest = createRequestHandler();
