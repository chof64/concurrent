// Modified in 2027 for Concurrent (@chof64/concurrent)
// These entries are supplied by the host and remain external in author bundles.
export const PLUGIN_CLIENT_ONLY_SDK_SPECIFIERS = [
  "@chof64/concurrent-plugin/client",
  "@chof64/concurrent-plugin/client/ui",
  // COMPAT(pluginReactNativeEntrypoint): added in v0.13.0, remove after 2027-04-20
  "@chof64/concurrent-plugin/client/react-native",
] as const;

const PLUGIN_SERVER_ONLY_SDK_SPECIFIERS = [
  "@chof64/concurrent-plugin/server",
  "@chof64/concurrent-plugin/server/provider",
  "@chof64/concurrent-plugin/server/usage",
  "@chof64/concurrent-plugin/server/authentication",
  "@chof64/concurrent-plugin/server/acp",
] as const;

export const PLUGIN_SDK_SPECIFIERS = [
  "@chof64/concurrent-plugin",
  ...PLUGIN_SERVER_ONLY_SDK_SPECIFIERS,
  ...PLUGIN_CLIENT_ONLY_SDK_SPECIFIERS,
] as const;

export function isPluginClientOnlySdkSpecifier(name: string): boolean {
  return (PLUGIN_CLIENT_ONLY_SDK_SPECIFIERS as readonly string[]).includes(name);
}

export function isPluginServerOnlySdkSpecifier(name: string): boolean {
  return (PLUGIN_SERVER_ONLY_SDK_SPECIFIERS as readonly string[]).includes(name);
}
