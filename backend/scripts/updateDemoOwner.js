require("dotenv").config({
  path: require("path").resolve(__dirname, "../.env.demo"),
});

const mongoose = require("mongoose");
const User = require("../models/User");

const updateDemoOwner = async () => {
  const { MONGO_URI, OWNER_NAME, OWNER_EMAIL, OWNER_PASSWORD } = process.env;

  if (!MONGO_URI || !OWNER_NAME || !OWNER_EMAIL || !OWNER_PASSWORD) {
    throw new Error("Complete the owner settings in .env.demo first");
  }

  if (OWNER_PASSWORD.length < 12) {
    throw new Error("The demo owner password must be at least 12 characters");
  }

  await mongoose.connect(MONGO_URI);

  if (!mongoose.connection.name.toLowerCase().includes("demo")) {
    throw new Error("Safety stop: this database name does not contain 'demo'");
  }

  const owners = await User.find({ role: "OWNER" }).select("+passwordHash");

  if (owners.length !== 1) {
    throw new Error(
      `Safety stop: expected exactly one demo owner, found ${owners.length}`
    );
  }

  const owner = owners[0];
  owner.name = OWNER_NAME;
  owner.email = OWNER_EMAIL.trim().toLowerCase();
  owner.passwordHash = OWNER_PASSWORD;

  await owner.save();

  console.log("Demo owner credentials updated successfully");
};

updateDemoOwner()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });