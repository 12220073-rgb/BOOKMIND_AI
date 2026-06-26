const bcrypt = require("bcrypt");

async function generate() {
  const rozaliPassword = "Rozali@2026Secure";
  const mostafaPassword = "Mostafa@2026Secure";

  const rozaliHash = await bcrypt.hash(rozaliPassword, 12);
  const mostafaHash = await bcrypt.hash(mostafaPassword, 12);

  console.log("Rozali hash:");
  console.log(rozaliHash);

  console.log("\nMostafa hash:");
  console.log(mostafaHash);
}

generate();