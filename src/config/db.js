const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

let isConnected = false;

const connectDB = async () => {
  if (isConnected) {
    console.log('Using existing database connection');
    return;
  }

  try {
    console.log('--- DB CONNECTING TO:', process.env.MONGODB_URI, '---');
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      bufferCommands: false, // Disable buffering to see real errors immediately
      serverSelectionTimeoutMS: 5000, // Timeout faster
    });
    isConnected = true;
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error de conexión a MongoDB: ${error.message}`);
    // No salimos con process.exit(1) en serverless para permitir reintentos
    throw error;
  }
};

module.exports = connectDB;
