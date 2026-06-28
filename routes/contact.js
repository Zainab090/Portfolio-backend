const express = require('express');
const { body, validationResult } = require('express-validator');
const rateLimit = require('express-rate-limit');
const Message = require('../models/Message');
const { sendContactNotification } = require('../utils/email');

const router = express.Router();

// Limit to 5 submissions per 15 minutes per IP - generous for real users,
// tight enough to blunt basic spam/bot abuse.
const contactLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many messages sent. Please try again in a few minutes.',
  },
});

const validateContact = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required')
    .isLength({ max: 100 })
    .withMessage('Name must be under 100 characters'),
  body('email')
    .trim()
    .notEmpty()
    .withMessage('Email is required')
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
  body('subject')
    .optional({ checkFalsy: true })
    .trim()
    .isLength({ max: 150 })
    .withMessage('Subject must be under 150 characters'),
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Message is required')
    .isLength({ min: 10, max: 5000 })
    .withMessage('Message must be between 10 and 5000 characters'),
];

// POST /api/contact
router.post('/', contactLimiter, validateContact, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }

  const { name, email, subject, message } = req.body;

  try {
    const saved = await Message.create({
      name,
      email,
      subject,
      message,
      ipAddress: req.ip,
    });

    // Don't let email failures block the user-facing success response -
    // the message is already safely stored.
    sendContactNotification({ name, email, subject, message }).catch(() => {});

    return res.status(201).json({
      success: true,
      message: "Message sent successfully. I'll get back to you soon!",
      id: saved._id,
    });
  } catch (err) {
    console.error('[contact] failed to save message:', err.message);
    return res.status(500).json({
      success: false,
      message: 'Something went wrong on our end. Please try again later.',
    });
  }
});

module.exports = router;
