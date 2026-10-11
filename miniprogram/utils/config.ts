// Public service addresses only. Do not put credentials in the application.
export const services = {
  contracts: "https://contracts.example.invalid",
  devices: "https://devices.example.invalid",
  socket: "wss://devices.example.invalid/events",
};
export function endpoint(service: "contracts" | "devices", path: string): string {
  return services[service].replace(/\/$/, "") + path;
}
