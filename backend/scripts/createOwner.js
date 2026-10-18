require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../models/User");

const createOwner = async () => {
  const { MONGO_URI, OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;

  if (!MONGO_URI || !OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
    throw new Error(
      "Set MONGO_URI, OWNER_NAME, OWNER_EMAIL, and OWNER_PASSWORD before running this script"
    );
  }

  if (OWNER_PASSWORD.length < 12) {
    throw new Error("OWNER_PASSWORD must be at least 12 characters");
  }

  await mongoose.connect(MONGO_URI);

  const existingUserCount = await User.countDocuments();

  if (existingUserCount > 0) {
    throw new Error(
      "This database already has an owner account; no account was created"
    );
  }

  await User.create({
    name: OWNER_NAME,
    email: OWNER_EMAIL,
    passwordHash: OWNER_PASSWORD,
    role: "OWNER",
  });

  console.log("Owner account created successfully");
};

createOwner()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });