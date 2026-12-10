import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return jwt.sign(
    { id: user._id, role: user.role },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function formatUser(user) {
  return {
    id: String(user._id),
    name: user.fullName,
    email: user.email,
    role: user.role,
  };
}

export async function login(req, res, next) {
  try {
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: {
          ...(!email ? { email: 'Email is required' } : {}),
          ...(!password ? { password: 'Password is required' } : {}),
        },
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.password);
    if (!passwordMatches) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password',
      });
    }

    const token = createToken(user);

    return res.status(200).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

export async function getCurrentUser(req, res) {
  return res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
}

export async function register(req, res, next) {
  try {
    const fullName = String(req.body.fullName ?? req.body.name ?? '').trim();
    const universityId = String(req.body.universityId ?? '').trim();
    const email = String(req.body.email ?? '').trim().toLowerCase();
    const password = String(req.body.password ?? '');
    const role = String(req.body.role ?? req.body.userType ?? 'student').trim().toLowerCase();

    const errors = {};

    if (fullName.length < 2) {
      errors.name = 'Full name must be at least 2 characters';
    }

    if (!email) {
      errors.email = 'Email is required';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.email = 'Please enter a valid email address';
    }

    if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Password must include uppercase, lowercase, and a number';
    }

    if (!['student', 'staff'].includes(role)) {
      errors.role = 'Public registration is limited to student or staff';
    }

    if (Object.keys(errors).length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors,
      });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Email already in use',
        errors: { email: 'Email already in use' },
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await User.create({
      fullName,
      universityId: universityId || undefined,
      email,
      password: passwordHash,
      userType: role,
      role,
    });

    const token = createToken(user);

    return res.status(201).json({
      success: true,
      token,
      user: formatUser(user),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Email already in use',
        errors: { email: 'Email already in use' },
      });
    }

    return next(error);
  }
}
