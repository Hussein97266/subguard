import "@testing-library/jest-dom/vitest";
import "fake-indexeddb/auto";

if (typeof globalThis.crypto !== "undefined" && !globalThis.crypto.randomUUID) {
  Object.defineProperty(globalThis.crypto, "randomUUID", {
    value: () =>
      "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
        const rand = Math.floor(Math.random() * 16);
        const value = char === "x" ? rand : (rand & 0x3) | 0x8;
        return value.toString(16);
      }),
  });
}
