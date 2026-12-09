import { BUILDINGS, CATEGORIES } from '../constants.js';

function trimString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Validate and sanitize a maintenance request submission payload.
 *
 * @param {unknown} body
 * @returns {{
 *   isValid: boolean,
 *   errors: Record<string, string>,
 *   sanitized: {
 *     title?: string,
 *     description: string,
 *     category: string,
 *     location: { building: string, floor?: string, room?: string }
 *   }
 * }}
 */
export function validateRequestPayload(body) {
  const errors = {};

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return {
      isValid: false,
      errors: { body: 'Request body must be a JSON object' },
      sanitized: null,
    };
  }

  const title = trimString(body.title);
  if (body.title !== undefined && body.title !== null && typeof body.title !== 'string') {
    errors.title = 'Title must be a string';
  } else if (title.length > 120) {
    errors.title = 'Title must be 120 characters or fewer';
  }

  const description = trimString(body.description);
  if (!description) {
    errors.description = 'Description is required';
  } else if (description.length < 10) {
    errors.description = 'Description must be at least 10 characters';
  } else if (description.length > 1000) {
    errors.description = 'Description must be 1000 characters or fewer';
  }

  const category = trimString(body.category);
  if (!category) {
    errors.category = 'Category is required';
  } else if (!CATEGORIES.includes(category)) {
    errors.category = `Category must be one of: ${CATEGORIES.join(', ')}`;
  }

  const location = body.location;
  let building = '';
  let floor = '';
  let room = '';

  if (!location || typeof location !== 'object' || Array.isArray(location)) {
    errors['location.building'] = 'Building is required';
  } else {
    building = trimString(location.building);
    if (!building) {
      errors['location.building'] = 'Building is required';
    } else if (!BUILDINGS.includes(building)) {
      errors['location.building'] = `Building must be one of: ${BUILDINGS.join(', ')}`;
    }

    if (location.floor !== undefined && location.floor !== null) {
      if (typeof location.floor !== 'string') {
        errors['location.floor'] = 'Floor must be a string';
      } else {
        floor = trimString(location.floor);
        if (floor.length > 30) {
          errors['location.floor'] = 'Floor must be 30 characters or fewer';
        }
      }
    }

    if (location.room !== undefined && location.room !== null) {
      if (typeof location.room !== 'string') {
        errors['location.room'] = 'Room must be a string';
      } else {
        room = trimString(location.room);
        if (room.length > 50) {
          errors['location.room'] = 'Room must be 50 characters or fewer';
        }
      }
    }
  }

  const sanitizedLocation = {
    building,
    ...(floor ? { floor } : {}),
    ...(room ? { room } : {}),
  };

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      ...(title ? { title } : {}),
      description,
      category,
      location: sanitizedLocation,
    },
  };
}

/**
 * Express middleware that validates POST /api/requests payloads.
 */
export function validateCreateRequest(req, res, next) {
  const { isValid, errors, sanitized } = validateRequestPayload(req.body);

  if (!isValid) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors,
    });
  }

  req.validatedRequest = sanitized;
  return next();
}
