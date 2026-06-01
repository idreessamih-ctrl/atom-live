import { Hatchet } from '@hatchet-dev/typescript-sdk';

// Initialize Hatchet client.
// It will automatically pick up HATCHET_CLIENT_HOSTNAME and HATCHET_CLIENT_TOKEN from the environment.
let hatchetClient: Hatchet | null = null;

try {
  hatchetClient = Hatchet.init();
  console.log('Hatchet client initialized successfully.');
} catch (error) {
  console.warn('Failed to initialize Hatchet client. Make sure HATCHET_CLIENT_TOKEN is set in your environment if you want to use durable execution. Falling back to immediate execution or pending connection.');
}

export const hatchet = hatchetClient;
