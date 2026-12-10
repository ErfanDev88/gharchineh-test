require('dotenv').config();
const mongoose = require('mongoose');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const r = await mongoose.connection.collection('users')
    .updateOne({ username: (process.argv[2] || '').toLowerCase() }, { $set: { role: 'admin' } });
  console.log(r.matchedCount ? 'ادمین شد' : 'کاربر پیدا نشد');
  await mongoose.disconnect();
})();
