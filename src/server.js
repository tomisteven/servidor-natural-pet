const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

// On Vercel, we don't start the server with app.listen()
// Vercel takes the exported app and handles the serverless execution.
if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    connectDB().then(() => {
        app.listen(PORT, () => {
            console.log(`Server running on port ${PORT}`);
        });
    }).catch(err => {
        console.error('Failed to connect to DB on startup:', err);
    });
} else {
    // On Vercel, we just ensure DB is connected when a request comes in
    // This is handled inside each request if we use middleware, 
    // or we can just call it here (top-level await is better in some cases)
    connectDB();
}

module.exports = app;
