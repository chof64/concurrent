// COMPAT(frameCodecs): added in v0.20.0, remove alias after 2027-06-05 once callers import @chof64/concurrent-protocol/frame-transport.
// Modified in 2027 for Concurrent (@chof64/concurrent)
export {
  FrameTransport as ChunkedTransport,
  FrameTransportProtocolError as ChunkedTransportProtocolError,
} from "./frame-transport.js";
