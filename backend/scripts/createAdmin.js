import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db.js';
import Admin from '../models/Admin.js';

dotenv.config();

const createInitialAdmin = async () => {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME?.trim() || 'Prayosha Admin';

  if (!email || !password) {
    console.error(
      'ADMIN_EMAIL and ADMIN_PASSWORD must be set in backend/.env before running this script.'
    );
    process.exitCode = 1;
    return;
  }

  if (password.length < 8) {
    console.error('ADMIN_PASSWORD must be at least 8 characters long.');
    process.exitCode = 1;
    return;
  }

  try {
    await connectDB();

    const existingAdmin = await Admin.findOne({ email });
    if (existingAdmin) {
      console.log(`Admin already exists for email: ${email}. Skipping creation.`);
      return;
    }

    const admin = await Admin.create({
      name,
      email,
      password,
      role: 'admin',
      isActive: true,
    });

    console.log(
      `Initial admin created successfully: ${admin.email} (id: ${admin._id})`
    );
  } catch (error) {
    console.error(`Failed to create initial admin: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

createInitialAdmin();
