import User from '../models/User.js';
import { connectDatabase, disconnectDatabase } from '../config/db.js';

const OLD_EMAIL = 'rahul@demo.com';
const NEW_EMAIL = 'mino@demo.com';
const NEW_NAME = 'Mino';

async function migrateRahulToMino() {
  const connected = await connectDatabase();
  if (!connected) {
    console.error('[migrate] Aborting: database connection is unavailable.');
    process.exitCode = 1;
    return;
  }

  try {
    const existingMino = await User.findOne({ email: NEW_EMAIL });
    const existingRahul = await User.findOne({ email: OLD_EMAIL });

    if (existingRahul && existingMino) {
      console.error(
        `[migrate] Both ${OLD_EMAIL} and ${NEW_EMAIL} already exist. Skipping automatic rename to avoid duplicates.`
      );
      process.exitCode = 1;
      return;
    }

    if (existingRahul) {
      const originalId = existingRahul._id.toString();
      await User.updateOne(
        { _id: existingRahul._id },
        { $set: { name: NEW_NAME, email: NEW_EMAIL } }
      );
      console.log(
        `[migrate] Renamed ${OLD_EMAIL} -> ${NEW_EMAIL} (${NEW_NAME}), preserved ObjectId=${originalId}.`
      );
      return;
    }

    if (existingMino) {
      console.log(
        `[migrate] Already migrated: ${NEW_NAME} <${NEW_EMAIL}> exists (ObjectId=${existingMino._id.toString()}).`
      );
      return;
    }

    console.log(
      `[migrate] Neither ${OLD_EMAIL} nor ${NEW_EMAIL} found. Run npm run seed to create demo accounts.`
    );
  } finally {
    await disconnectDatabase();
  }
}

migrateRahulToMino().catch((error) => {
  console.error('[migrate] Unexpected error:', error.message);
  process.exit(1);
});

