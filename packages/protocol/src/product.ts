// Concurrent product identity for pairing isolation (@chof64/concurrent).
//
// Concurrent and Paseo share wire-format ancestry but are independent products:
// a Concurrent app must only pair with a Concurrent daemon, and a Concurrent
// daemon must only admit Concurrent clients. Both directions enforce this at
// the hello handshake (protocol version + product tag) and at pairing-offer
// parse time (product tag on every offer).

/** Product tag stamped on hellos, server_info payloads, and pairing offers. */
export const CONCURRENT_PRODUCT_ID = "concurrent";

/**
 * WebSocket handshake protocol version. Bumped to 2 for Concurrent
 * independence: version-1 peers (all Paseo software and pre-independence
 * Concurrent builds) are rejected as incompatible.
 */
export const WS_PROTOCOL_VERSION = 2;
