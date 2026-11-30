import mongoose, { type ConnectOptions } from 'mongoose';

export const connect = async (uri: string, options: ConnectOptions = {}): Promise<void> => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, ...options });
};

export const disconnect = async (): Promise<void> => {
  await mongoose.disconnect();
};

// Health check of a service that only talks to the database (the worker's `/health`, AD-267).
export const isConnected = (): boolean => mongoose.connection.readyState === 1;
