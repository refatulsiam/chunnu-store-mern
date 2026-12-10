require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const { connectDB } = require('./utils/db');
const app = require('./app');

const PORT = process.env.PORT || 5000;

// লোকালে: DB না থাকলেও সার্ভার চালু হবে, যাতে /api/health চেক করা যায়।
// DB-নির্ভর রুট তখন 503 দেবে। Vercel-এ এই ফাইল ব্যবহৃত হয় না (api/index.js ব্যবহৃত হয়)।
connectDB()
  .then(() => console.log('MongoDB connected'))
  .catch((e) => console.error('MongoDB connection failed (সার্ভার তবুও চালু থাকবে, DB রুট 503 দেবে):', e.message))
  .finally(() => {
    app.listen(PORT, () => console.log(`চুন্নু স্টোর সার্ভার চলছে: http://localhost:${PORT}`));
  });
