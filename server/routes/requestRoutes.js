import express from 'express';
import {
  createRequest,
  getMyRequests,
  getRequestOptions,
} from '../controllers/requestController.js';
import { protect } from '../middleware/authMiddleware.js';
import { validateCreateRequest } from '../middleware/validateRequest.js';

export function createRequestRouter(options = {}) {
  const router = express.Router();
  const protectMiddleware = options.protect || protect;
  const validateMiddleware = options.validateCreateRequest || validateCreateRequest;
  const handlers = options.handlers || {
    createRequest,
    getMyRequests,
    getRequestOptions,
  };

  router.get('/options', handlers.getRequestOptions);
  router.post('/', protectMiddleware, validateMiddleware, handlers.createRequest);
  router.get('/', protectMiddleware, handlers.getMyRequests);

  return router;
}

const requestRoutes = createRequestRouter();

export default requestRoutes;
