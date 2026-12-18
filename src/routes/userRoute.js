const express = require('express');
const checkUserAuth = require('../middlewares/authMiddleware');
const ConnectionModel = require('../models/connectionModel');
const { User } = require('../models/userModel');

const userRouter = express.Router();

userRouter.get('/me/connections', checkUserAuth, async (req, res) => {
  try {
    const currentUser = req.user;

    const connections = await ConnectionModel.find({
      $or: [
        { fromUserId: currentUser._id, status: 'accepted' },
        { toUserId: currentUser._id, status: 'accepted' },
      ],
    })
      .populate('fromUserId', ['firstName', 'lastName'])
      .populate('toUserId', ['firstName', 'lastName']);

    if (!connections) {
      return res.status(404).send('connection topilmadi 404!');
    }

    const data = connections.map((connection) => {
      if (connection.fromUserId.id === currentUser.id) {
        return connection.toUserId;
      }
      return connection.fromUserId;
    });

    res.json({
      message: 'Hamma connection requestlar',
      connectionsCount: data.length,
      connections: data,
    });
  } catch (error) {
    res.status(401).send(error.message);
  }
});

userRouter.get('/me/requests', checkUserAuth, async (req, res) => {
  try {
    const currentUser = req.user;

    const requests = await ConnectionModel.find({
      status: 'followRequest',
      $or: [{ toUserId: currentUser._id }, { fromUserId: currentUser._id }],
    })
      .populate('fromUserId', ['firstName', 'lastName', 'avatar', 'about', 'skills'])
      .populate('toUserId', ['firstName', 'lastName', 'avatar', 'about', 'skills']);

    const incoming = [];
    const outgoing = [];

    requests.forEach((request) => {
      if (!request.fromUserId || !request.toUserId) return;

      if (request.toUserId.id === currentUser.id) {
        incoming.push({
          connectionId: request._id,
          status: request.status,
          createdAt: request.createdAt,
          user: request.fromUserId,
        });
      } else {
        outgoing.push({
          connectionId: request._id,
          status: request.status,
          createdAt: request.createdAt,
          user: request.toUserId,
        });
      }
    });

    res.json({ incoming, outgoing });
  } catch (error) {
    res.status(401).send(error.message);
  }
});

userRouter.get('/list', checkUserAuth, async (req, res) => {
  try {
    const currentUser = req.user;
    const search = (req.query.search || '').trim();
    const filter = { _id: { $ne: currentUser._id } };

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [
        { firstName: regex },
        { lastName: regex },
        { role: regex },
        { skills: regex },
      ];
    }

    const users = await User.find(filter)
      .select('firstName lastName avatar about skills role')
      .limit(50);

    res.json({ usersCount: users.length, users });
  } catch (error) {
    res.status(400).send(error.message);
  }
});

module.exports = userRouter;
