const app = require('./app');
const connectDB = require('./config/db');

const PORT = process.env.PORT || 5000;

// On Vercel, we don't start the server with app.listen()
// Vercel takes the exported app and handles the serverless execution.
const app = require('./app');

const PORT = process.env.PORT || 5000;

if (process.env.NODE_ENV !== 'production' || !process.env.VERCEL) {
    app.listen(PORT, () => {
        console.log(`Server running on port ${PORT}`);
    });
}

module.exports = app;
