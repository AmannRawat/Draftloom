import User from '../models/User.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { hashPassword } from '../services/authService.js';

const DEMO_PASSWORD = process.env.DEMO_USER_PASSWORD || 'DemoUser123!';

const DEMO_USERS = [
  { name: 'Aman', email: 'aman@demo.com' },
  { name: 'Mino', email: 'mino@demo.com' },
];

async function seedUsers() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[seed] Aborting: database connection is unavailable.');
    process.exitCode = 1;
    return;
  }

  try {
    const passwordHash = await hashPassword(DEMO_PASSWORD);

    for (const demoUser of DEMO_USERS) {
      const result = await User.updateOne(
        { email: demoUser.email },
        {
          $setOnInsert: {
            name: demoUser.name,
            email: demoUser.email,
            passwordHash,
          },
        },
        { upsert: true }
      );

      if (result.upsertedCount > 0) {
        console.log(`[seed] Created demo user: ${demoUser.name} <${demoUser.email}>`);
      } else {
        console.log(`[seed] Skipped existing user: ${demoUser.name} <${demoUser.email}>`);
      }
    }
  } finally {
    await disconnectDatabase();
  }
}

seedUsers().catch((error) => {
  console.error('[seed] Unexpected error:', error.message);
  process.exit(1);
});

