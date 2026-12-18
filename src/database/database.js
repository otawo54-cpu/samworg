
const mongoose = require('mongoose');

// SRV (mongodb+srv) so'rovi ba'zi tarmoqlarda EBADRESP beradi, shuning uchun
// shard manzillari to'g'ridan-to'g'ri yozildi (replicaSet va authSource bilan).
const DATABASE_URI =
  'mongodb://shokhrukhdot_db_user:shokhrukhdot_db_user-sn2@ac-2enxxc8-shard-00-00.4whwhan.mongodb.net:27017,ac-2enxxc8-shard-00-01.4whwhan.mongodb.net:27017,ac-2enxxc8-shard-00-02.4whwhan.mongodb.net:27017/gurung?ssl=true&replicaSet=atlas-fse63x-shard-0&authSource=admin&retryWrites=true&w=majority';

async function connectDatabase() {
  try {
    await mongoose.connect(DATABASE_URI);
    console.log('database connected successfully');
  } catch (error) {
    console.log('something went wront', error);
  }
}

module.exports = { connectDatabase };