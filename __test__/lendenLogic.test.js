// __tests__/lenDenLogic.test.js
//
// Setup (run once):
//   npx expo install jest-expo jest @types/jest --dev
// Add to package.json:
//   "scripts": { "test": "jest" },
//   "jest": { "preset": "jest-expo" }
//
// Run:
//   npx jest                 (just run tests)
//   npx jest --coverage      (run tests + print coverage %)

// Mock AsyncStorage so tests never touch real phone storage (dependency isolation)
jest.mock("@react-native-async-storage/async-storage", () =>
  require("@react-native-async-storage/async-storage/jest/async-storage-mock"),
);

import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  applyDelta,
  cleanName,
  norm,
  sideOf,
  formatMoney,
  describeBalance,
  loadData,
  saveData,
  STORAGE_KEY,
} from "../lenDenLogic";

// ---------------------------------------------------------------------------
// T1–T9: applyDelta and the small helper functions
// ---------------------------------------------------------------------------
describe("applyDelta", () => {
  test("T1: adding a new person creates one entry", () => {
    const res = applyDelta([], "Rahim", 500);
    expect(res.balances).toHaveLength(1);
    expect(res.balances[0]).toMatchObject({ name: "Rahim", balance: 500 });
    expect(res.after).toBe(500);
    expect(res.id).not.toBeNull();
  });

  test("T2: same name (any case) merges into the existing entry", () => {
    const first = applyDelta([], "Rahim", 500);
    const second = applyDelta(first.balances, "rahim", 200);
    expect(second.balances).toHaveLength(1);
    expect(second.balances[0].balance).toBe(700);
  });

  test("T3: an opposite-side amount reduces the balance but keeps the side", () => {
    const first = applyDelta([], "Rahim", 500); // পাওনা 500
    const second = applyDelta(first.balances, "Rahim", -200);
    expect(second.after).toBe(300);
    expect(sideOf(second.after)).toBe("lena"); // still পাওনা
  });

  test("T4: crossing zero flips the person to the other side", () => {
    const first = applyDelta([], "Rahim", 100); // পাওনা 100
    const second = applyDelta(first.balances, "Rahim", -250);
    expect(second.after).toBe(-150);
    expect(sideOf(second.after)).toBe("dena"); // now দেনা
  });

  test("T5: settling exactly to zero removes the entry", () => {
    const first = applyDelta([], "Rahim", 300);
    const second = applyDelta(first.balances, "rahim", -300);
    expect(second.balances).toHaveLength(0);
    expect(second.after).toBe(0);
    expect(second.id).toBeNull();
  });

  test("T6: cleanName collapses extra whitespace", () => {
    expect(cleanName("  Rahim   Khan ")).toBe("Rahim Khan");
    const res = applyDelta([], "  Rahim   Khan ", 100);
    expect(res.balances[0].name).toBe("Rahim Khan");
  });

  test("T7: amounts round to 2 decimal places", () => {
    const first = applyDelta([], "Rahim", 0.1);
    const second = applyDelta(first.balances, "Rahim", 0.2);
    expect(second.after).toBeCloseTo(0.3, 2);
  });

  test("T8: sideOf maps sign to lena/dena", () => {
    expect(sideOf(5)).toBe("lena");
    expect(sideOf(-5)).toBe("dena");
  });

  test("T9: describeBalance reads correctly for each case", () => {
    expect(describeBalance("Rahim", 300)).toBe("Rahim owes you " + formatMoney(300));
    expect(describeBalance("Rahim", -300)).toBe("You owe Rahim " + formatMoney(300));
    expect(describeBalance("Rahim", 0)).toBe("Rahim is fully settled");
  });
});

// ---------------------------------------------------------------------------
// M1–M3: loadData / saveData with a mocked AsyncStorage
// ---------------------------------------------------------------------------
describe("loadData / saveData (AsyncStorage mocked)", () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  test("M1: migrates old v1 data into one balance per person", async () => {
    await AsyncStorage.setItem(
      "myapp_lenden_v1",
      JSON.stringify({
        lena: [{ name: "Karim", amount: 400 }],
        dena: [{ name: "Karim", amount: 150 }],
      }),
    );
    const data = await loadData();
    expect(data.balances).toHaveLength(1);
    expect(data.balances[0].name).toBe("Karim");
    expect(data.balances[0].balance).toBe(250); // 400 owed to me - 150 I owe = net 250
  });

  test("M2: a storage error returns empty data instead of crashing", async () => {
    const spy = jest
      .spyOn(AsyncStorage, "getItem")
      .mockRejectedValueOnce(new Error("storage unavailable"));
    const data = await loadData();
    expect(data).toEqual({ balances: [], history: [] });
    spy.mockRestore();
  });

  test("M3: saveData writes to the current storage key", async () => {
    const setSpy = jest.spyOn(AsyncStorage, "setItem");
    await saveData([{ id: "1", name: "Rahim", balance: 100 }], []);
    expect(setSpy).toHaveBeenCalledWith(
      STORAGE_KEY,
      expect.stringContaining("Rahim"),
    );
    setSpy.mockRestore();
  });
});