// Modified in 2026 for Concurrent (@chof64/concurrent)
import { describe, expect, it } from "vitest";

import {
  resolveLocalTargetFile,
  saveLocalFile,
  writeLocalFile,
  type LocalTargetFile,
} from "@/utils/save-local-file";

describe("saveLocalFile", () => {
  it("assembles multi-chunk parts directly into a Blob on web and Electron without touching native APIs", async () => {
    const backing = new Uint8Array([99, 1, 2, 3, 4, 99]);
    const sliceA = backing.subarray(1, 3);
    const sliceB = backing.subarray(3, 5);
    const savedBlobs: Array<{ blob: Blob; fileName: string }> = [];
    let touchedNative = false;

    await saveLocalFile(
      {
        parts: [sliceA, sliceB],
        fileName: "dictation-2026-01-05-090407.wav",
        mimeType: "audio/wav",
      },
      {
        isWeb: true,
        saveBrowserBlob: (blob, fileName) => savedBlobs.push({ blob, fileName }),
        resolveTargetFile: () => {
          touchedNative = true;
          throw new Error("Unexpected native target resolution on web");
        },
        isSharingAvailable: async () => {
          touchedNative = true;
          return true;
        },
      },
    );

    expect(touchedNative).toBe(false);
    expect(savedBlobs).toHaveLength(1);
    expect(savedBlobs[0].fileName).toBe("dictation-2026-01-05-090407.wav");
    expect(savedBlobs[0].blob.type).toBe("audio/wav");
    expect(Array.from(new Uint8Array(await savedBlobs[0].blob.arrayBuffer()))).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it("defaults null MIME type to application/octet-stream on web", async () => {
    const bytes = new Uint8Array([10, 20, 30]);
    const savedBlobs: Array<{ blob: Blob; fileName: string }> = [];

    await saveLocalFile(
      {
        parts: [bytes],
        fileName: "report.bin",
        mimeType: null,
      },
      {
        isWeb: true,
        saveBrowserBlob: (blob, fileName) => savedBlobs.push({ blob, fileName }),
      },
    );

    expect(savedBlobs).toHaveLength(1);
    expect(savedBlobs[0].blob.type).toBe("application/octet-stream");
    expect(Array.from(new Uint8Array(await savedBlobs[0].blob.arrayBuffer()))).toEqual([
      10, 20, 30,
    ]);
  });

  it("writes concatenated parts to cache and invokes sharing on native platforms", async () => {
    const written: Array<{ uri: string; bytes: Uint8Array }> = [];
    const shared: Array<{ uri: string; mimeType?: string; dialogTitle: string }> = [];

    await saveLocalFile(
      {
        parts: [new Uint8Array([1, 2]), new Uint8Array([3, 4, 5])],
        fileName: "dictation-2026-01-05-090407.wav",
        mimeType: "audio/wav",
      },
      {
        isWeb: false,
        resolveTargetFile: (name): LocalTargetFile => ({
          uri: `file:///cache/${name}`,
          exists: false,
          write: (content) => written.push({ uri: `file:///cache/${name}`, bytes: content }),
        }),
        isSharingAvailable: async () => true,
        shareFile: async (uri, options) => {
          shared.push({ uri, ...options });
        },
      },
    );

    expect(written).toHaveLength(1);
    expect(written[0].uri).toBe("file:///cache/dictation-2026-01-05-090407.wav");
    expect(Array.from(written[0].bytes)).toEqual([1, 2, 3, 4, 5]);
    expect(shared).toEqual([
      {
        uri: "file:///cache/dictation-2026-01-05-090407.wav",
        mimeType: "audio/wav",
        dialogTitle: "Share dictation-2026-01-05-090407.wav",
      },
    ]);
  });

  it("passes a single-part buffer straight through to File.write without copying", async () => {
    const single = new Uint8Array([7, 8, 9]);
    let received: Uint8Array | null = null;

    const uri = await writeLocalFile(
      {
        parts: [single],
        fileName: "sample.bin",
        mimeType: "application/octet-stream",
      },
      {
        isWeb: false,
        resolveTargetFile: (name): LocalTargetFile => ({
          uri: `file:///cache/${name}`,
          exists: false,
          write: (content) => {
            received = content;
          },
        }),
      },
    );

    expect(uri).toBe("file:///cache/sample.bin");
    expect(received).toBe(single);
  });

  it("sanitizes filenames and avoids collisions when resolving native cache targets", () => {
    const existing = new Set(["bad_name.wav", "bad_name (1).wav"]);
    const resolved = resolveLocalTargetFile("bad/name.wav", (safeName) => ({
      uri: `file:///cache/${safeName}`,
      exists: existing.has(safeName),
      write: () => {},
    }));
    expect(resolved.uri).toBe("file:///cache/bad_name (2).wav");
  });
});
