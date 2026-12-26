const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config();

let isConnected = false;
let connectionPromise = null;

/**
 * Conexión única y reutilizable a MongoDB.
 * Evita que pedidos concurrentes (por ejemplo en serverless) disparen
 * múltiples conexiones al mismo tiempo.
 */
const connectDB = async () => {
  if (isConnected) return;

  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI no está configurado en las variables de entorno');
  }

  if (!connectionPromise) {
    connectionPromise = mongoose
      .connect(process.env.MONGODB_URI, {
        bufferCommands: false, // Disable buffering to see real errors immediately
        serverSelectionTimeoutMS: 5000,
      })
      .then((conn) => {
        isConnected = true;
        console.log(`MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
        return conn;
      })
      .catch((error) => {
        connectionPromise = null;
        console.error(`Error de conexión a MongoDB: ${error.message}`);
        throw error;
      });
  }

  return connectionPromise;
};

module.exports = connectDB;
