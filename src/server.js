const express = require('express');
const path = require('path');
const { connectDatabase } = require('./database/database.js');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const authRouter = require('./routes/authRoute.js');
const profileRouter = require('./routes/profileRoute.js');
const connectionRouter = require('./routes/connection.js');
const userRouter = require('./routes/userRoute.js');


const app = express();

app.use(express.json());
app.use(cookieParser());

app.use(cors({ origin: ['http://127.0.0.1:5500', 'http://localhost:5500'], credentials: true }));

app.use(express.static(path.join(__dirname, '..', 'public')));

app.use('/auth', authRouter);
app.use('/profile', profileRouter)
app.use('/connection', connectionRouter)
app.use('/user/', userRouter)

const PORT = process.env.PORT || 7777;

setup();
async function setup() {
  await connectDatabase();
  app.listen(PORT, () => {
    console.log(`server is running on port ${PORT}`);
  });
}




