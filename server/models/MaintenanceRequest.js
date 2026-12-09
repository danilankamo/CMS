import mongoose from 'mongoose';
import { BUILDINGS, CATEGORIES, REQUEST_STATUSES } from '../constants.js';

const locationSchema = new mongoose.Schema(
  {
    building: {
      type: String,
      enum: {
        values: BUILDINGS,
        message: 'Invalid campus building',
      },
      required: [true, 'Building is required'],
      trim: true,
    },
    floor: {
      type: String,
      trim: true,
      maxlength: [30, 'Floor must be 30 characters or fewer'],
    },
    room: {
      type: String,
      trim: true,
      maxlength: [50, 'Room must be 50 characters or fewer'],
    },
  },
  { _id: false }
);

const maintenanceRequestSchema = new mongoose.Schema(
  {
    requestId: {
      type: String,
      unique: true,
      required: [true, 'Request ID is required'],
      trim: true,
    },
    title: {
      type: String,
      trim: true,
      maxlength: [120, 'Title must be 120 characters or fewer'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [1000, 'Description must be 1000 characters or fewer'],
    },
    category: {
      type: String,
      enum: {
        values: CATEGORIES,
        message: 'Invalid maintenance category',
      },
      required: [true, 'Category is required'],
      trim: true,
    },
    location: {
      type: locationSchema,
      required: [true, 'Location is required'],
    },
    status: {
      type: String,
      enum: {
        values: REQUEST_STATUSES,
        message: 'Invalid request status',
      },
      default: 'Submitted',
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Requester is required'],
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        ret.id = ret._id.toString();
        delete ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

maintenanceRequestSchema.index({ requester: 1, createdAt: -1 });

const MaintenanceRequest = mongoose.model('MaintenanceRequest', maintenanceRequestSchema);

export default MaintenanceRequest;
