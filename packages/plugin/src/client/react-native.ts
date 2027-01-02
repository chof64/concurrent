// COMPAT(pluginReactNativeEntrypoint): added in v0.13.0, remove after 2027-04-20
// Modified in 2027 for Concurrent (@chof64/concurrent)
/** @deprecated Import Paseo UI from @chof64/concurrent-plugin/client/ui. */
export * from "./ui.js";

/** @deprecated Render StreamedText from @chof64/concurrent-plugin/client/ui. Removed after 2027-04-20 with this entry. */
export declare function useRevealedText(text: string, phase: "streaming" | "complete"): string;
