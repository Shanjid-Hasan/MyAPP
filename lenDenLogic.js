import AsyncStorage from "@react-native-async-storage/async-storage";
import { CURRENCY } from "./theme";

export const STORAGE_KEY = "myapp_lenden_v2";
const OLD_KEY = "myapp_lenden_v1";

// A person has ONE signed balance:
//   balance > 0  -> they owe me   (পাওনা)
//   balance < 0  -> I owe them    (দেনা)
//   balance = 0  -> settled, entry removed

export const cleanName = (s) => s.trim().replace(/\s+/g, " ");
export const norm = (s) => cleanName(s).toLowerCase();
const round2 = (n) => Math.round(n * 100) / 100;

export const sideOf = (balance) => (balance > 0 ? "lena" : "dena");

export const formatMoney = (n) =>
  CURRENCY +
  " " +
  Number(n).toLocaleString("en-US", { maximumFractionDigits: 2 });

export const newId = () =>
  Date.now().toString() + Math.random().toString(36).slice(2, 6);

// Adds `delta` to the person's balance (creates the person if new, removes if it becomes 0).
export function applyDelta(balances, name, delta) {
  const key = norm(name);
  const existing = balances.find((b) => norm(b.name) === key);
  const before = existing ? existing.balance : 0;
  const after = round2(before + delta);
  let next;
  let id = null;
  if (Math.abs(after) < 0.005) {
    next = balances.filter((b) => b !== existing);
  } else if (existing) {
    id = existing.id;
    next = balances.map((b) => (b === existing ? { ...b, balance: after } : b));
  } else {
    id = newId();
    next = [{ id, name: cleanName(name), balance: after }, ...balances];
  }
  return {
    balances: next,
    before,
    after: Math.abs(after) < 0.005 ? 0 : after,
    id,
  };
}

export function describeBalance(name, after) {
  if (after > 0) return `${name} owes you ${formatMoney(after)}`;
  if (after < 0) return `You owe ${name} ${formatMoney(-after)}`;
  return `${name} is fully settled`;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

export function formatTime(ts) {
  const d = new Date(ts);
  let h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}, ${h}:${String(m).padStart(2, "0")} ${ampm}`;
}

export async function loadData() {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return { balances: d.balances || [], history: d.history || [] };
    }
    // Migrate data saved by the first version of the app
    const old = await AsyncStorage.getItem(OLD_KEY);
    if (old) {
      const d = JSON.parse(old);
      let balances = [];
      (d.lena || []).forEach((i) => {
        balances = applyDelta(balances, i.name, Number(i.amount)).balances;
      });
      (d.dena || []).forEach((i) => {
        balances = applyDelta(balances, i.name, -Number(i.amount)).balances;
      });
      return { balances, history: [] };
    }
  } catch (e) {
    // fall through to empty data
  }
  return { balances: [], history: [] };
}

export async function saveData(balances, history) {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ balances, history }),
    );
  } catch (e) {
    // ignore
  }
}
