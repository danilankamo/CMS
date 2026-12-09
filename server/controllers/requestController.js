import { BUILDINGS, CATEGORIES, REQUEST_STATUSES } from '../constants.js';
import { validateRequestPayload } from '../middleware/validateRequest.js';
import Counter from '../models/Counter.js';
import MaintenanceRequest from '../models/MaintenanceRequest.js';

/**
 * Format a sequential request identifier like REQ-2026-00001.
 *
 * @param {number} year
 * @param {number} seq
 * @returns {string}
 */
export function formatRequestId(year, seq) {
  return `REQ-${year}-${String(seq).padStart(5, '0')}`;
}

/**
 * Create request controller handlers with optional model injection for unit testing.
 *
 * @param {{
 *   RequestModel?: typeof MaintenanceRequest,
 *   CounterModel?: typeof Counter,
 *   getYear?: () => number
 * }} [deps]
 */
export function createRequestController(deps = {}) {
  const RequestModel = deps.RequestModel || MaintenanceRequest;
  const CounterModel = deps.CounterModel || Counter;
  const getYear = deps.getYear || (() => new Date().getFullYear());

  async function createRequest(req, res, next) {
    try {
      let payload = req.validatedRequest;

      if (!payload) {
        const result = validateRequestPayload(req.body);
        if (!result.isValid) {
          return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: result.errors,
          });
        }
        payload = result.sanitized;
      }

      const year = getYear();
      const seq = await CounterModel.getNextSequence(`request-${year}`);
      const requestId = formatRequestId(year, seq);

      const created = await RequestModel.create({
        requestId,
        ...(payload.title ? { title: payload.title } : {}),
        description: payload.description,
        category: payload.category,
        location: {
          building: payload.location.building,
          ...(payload.location.floor ? { floor: payload.location.floor } : {}),
          ...(payload.location.room ? { room: payload.location.room } : {}),
        },
        status: 'Submitted',
        requester: req.user.id,
      });

      return res.status(201).json({
        success: true,
        request: created,
      });
    } catch (err) {
      return next(err);
    }
  }

  async function getMyRequests(req, res, next) {
    try {
      const requests = await RequestModel.find({ requester: req.user.id }).sort({
        createdAt: -1,
      });

      return res.status(200).json({
        success: true,
        requests,
      });
    } catch (err) {
      return next(err);
    }
  }

  function getRequestOptions(_req, res) {
    return res.status(200).json({
      success: true,
      categories: CATEGORIES,
      buildings: BUILDINGS,
      statuses: REQUEST_STATUSES,
    });
  }

  return {
    createRequest,
    getMyRequests,
    getRequestOptions,
  };
}

export const { createRequest, getMyRequests, getRequestOptions } = createRequestController();
