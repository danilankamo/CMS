import mongoose from 'mongoose';

export async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI environment variable is required');
  }
  const conn = await mongoose.connect(uri);
  return conn;
}
