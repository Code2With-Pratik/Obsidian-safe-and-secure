import { lookup } from "node:dns/promises";
import { get as httpGet, type IncomingMessage } from "node:http";
import { get as httpsGet } from "node:https";
import { BlockList, isIP } from "node:net";

const restricted = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8],
  ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24],
  ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24],
  ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]
] as const) restricted.addSubnet(network, prefix, "ipv4");
restricted.addSubnet("2001::", 23, "ipv6");
restricted.addSubnet("2001:db8::", 32, "ipv6");
restricted.addSubnet("2002::", 16, "ipv6");
restricted.addSubnet("3fff::", 20, "ipv6");
const globalIPv6 = new BlockList();
globalIPv6.addSubnet("2000::", 3, "ipv6");

export async function getPublicHttp(url: URL, signal: AbortSignal): Promise<IncomingMessage> {
  if (!["http:", "https:"].includes(url.protocol) || url.port || url.username || url.password) {
    throw new Error("Invalid preview destination");
  }
  const hostname = url.hostname.replace(/^\[|\]$/g, "");
  if (!hostname.includes(".") && !isIP(hostname)) throw new Error("Invalid preview host");
  const ipFamily = isIP(hostname);
  const addresses = ipFamily ? [{ address: hostname, family: ipFamily }] : await lookup(hostname, { all: true });
  if (!addresses.length || addresses.some(({ address, family }) =>
    family === 4 ? restricted.check(address, "ipv4")
      : !globalIPv6.check(address, "ipv6") || restricted.check(address, "ipv6")
  )) throw new Error("Non-public preview destination");

  signal.throwIfAborted();
  const get = url.protocol === "https:" ? httpsGet : httpGet;
  // Keep the HTTP Host and TLS certificate checks on the original hostname.
  // The socket reuses only DNS answers that passed the address policy.
  return new Promise((resolve, reject) => {
    const request = get(url, {
      signal,
      agent: false,
      headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": "Obsidian Link Preview" },
      lookup: (_hostname, options, callback) => {
        if (options.all) callback(null, addresses);
        else callback(null, addresses[0].address, addresses[0].family);
      }
    }, resolve);
    request.once("error", reject);
  });
}
