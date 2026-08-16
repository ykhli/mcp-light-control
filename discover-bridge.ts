import HueApi, { HueBridge } from "./utils/hueApi.js";
import minimist from "minimist";
import readline from "readline";

const argv = minimist(process.argv.slice(2));

function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
    rl.on("close", () => resolve(""));
  });
}

async function createUsername(bridge: HueBridge): Promise<string> {
  const api = new HueApi(bridge.internalipaddress, "", false);
  const deviceType = "morse-code-light-service";
  console.log("Press the link button on your Hue bridge when ready.");
  await prompt("Press Enter to attempt creating a username: ");

  const maxAttempts = 5;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await api.createUser(deviceType);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.error(`Attempt ${attempt} of ${maxAttempts} failed: ${message}`);
      if (attempt === maxAttempts) {
        throw new Error(`Could not create a Hue username after ${maxAttempts} attempts. Last error: ${message}`);
      }
      const retry = await prompt("Retry? (y/N): ");
      if (retry.toLowerCase() !== "y") {
        throw new Error("Hue username creation was cancelled.");
      }
    }
  }

  throw new Error("Could not create a Hue username.");
}

async function main(): Promise<void> {
  console.log("Discovering Hue bridges...");
  const bridges = await HueApi.discoverBridge();

  if (bridges.length === 0) {
    console.log("No Hue bridges found. Make sure your Hue bridge is powered on and on the same network.");
    process.exit(1);
  }

  console.log("Found the following Hue bridge(s):");
  bridges.forEach((bridge, index) => {
    console.log(`  ${index + 1}. ${bridge.name || bridge.id} (${bridge.internalipaddress})`);
  });

  let bridge = bridges[0];
  if (bridges.length > 1) {
    const choice = await prompt(`Select a bridge [1-${bridges.length}] (default 1): `);
    const selectedIndex = parseInt(choice || "1", 10);
    if (!Number.isNaN(selectedIndex) && selectedIndex >= 1 && selectedIndex <= bridges.length) {
      bridge = bridges[selectedIndex - 1];
    }
  }

  console.log(`Bridge IP: ${bridge.internalipaddress}`);

  let shouldCreate = Boolean(argv["setup-only"]);
  if (!shouldCreate) {
    const answer = await prompt("Would you like to create a Hue username? (y/N): ");
    shouldCreate = answer.toLowerCase() === "y";
  }

  if (shouldCreate) {
    const username = await createUsername(bridge);
    console.log(`Hue username: ${username}`);
    console.log("Add these values to your MCP environment:");
    console.log(`  BRIDGE_IP: ${bridge.internalipaddress}`);
    console.log(`  HUE_USERNAME: ${username}`);
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
