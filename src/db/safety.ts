export interface TargetPolicy {
  allowedHosts: readonly string[];
  nodeEnv: string | undefined;
}

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "::1"];

export function assertSafeTarget(host: string, policy: TargetPolicy): void {
  if (policy.nodeEnv?.trim().toLowerCase() === "production") {
    throw new Error("Refusing to use a database while NODE_ENV is production.");
  }
  const isLocal = LOCAL_HOSTS.includes(host.toLowerCase()) || host.startsWith("/");
  if (!isLocal && !policy.allowedHosts.includes(host)) {
    throw new Error(
      `Refusing to use database host "${host}" because it is not local. ` +
        `If it is a disposable development database, add it to database.allowedHosts in the config.`,
    );
  }
}
