import React, { useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  AppState,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "./theme";
import { formatMoney, formatTime, cleanName, newId } from "./lenDenLogic";

const STORAGE_KEY = "myapp_finance_v1";

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

// Month id like 202611 (year*100 + month index). Each item belongs to the month it was added in.
const monthKey = (ts) => {
  const d = new Date(ts);
  return d.getFullYear() * 100 + d.getMonth();
};
const monthLabel = (key) => `${MONTHS[key % 100]} ${Math.floor(key / 100)}`;

export default function FinanceScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);

  const [items, setItems] = useState([]); // { id, name, price, time }
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [view, setView] = useState("main"); // 'main' | 'history'
  const [openKey, setOpenKey] = useState(null); // expanded month in history
  const [tick, setTick] = useState(0); // bumps when the month changes

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw).items || [];
          setItems(saved.map((i) => ({ ...i, time: i.time || Date.now() })));
        }
      } catch (e) {
        // start empty
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded)
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ items })).catch(
        () => {},
      );
  }, [items, loaded]);

  // Re-check the month when the app comes back to the screen, and when the month ends while it is open
  useEffect(() => {
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") setTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  const curKey = monthKey(Date.now());

  useEffect(() => {
    const now = new Date();
    const nextMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      1,
    ).getTime();
    const ms = Math.min(nextMonth - now.getTime() + 1000, 2000000000);
    const id = setTimeout(() => setTick((t) => t + 1), ms);
    return () => clearTimeout(id);
  }, [curKey, tick]);

  const currentItems = items.filter((i) => monthKey(i.time) === curKey);
  const total = currentItems.reduce((s, i) => s + Number(i.price || 0), 0);

  // Previous months, newest first
  const pastGroups = useMemo(() => {
    const map = {};
    items.forEach((i) => {
      const k = monthKey(i.time);
      if (k === curKey) return;
      if (!map[k])
        map[k] = { key: k, label: monthLabel(k), items: [], total: 0 };
      map[k].items.push(i);
      map[k].total += Number(i.price || 0);
    });
    return Object.values(map)
      .sort((a, b) => b.key - a.key)
      .map((g) => ({ ...g, items: g.items.sort((a, b) => b.time - a.time) }));
  }, [items, curKey]);
  const pastTotal = pastGroups.reduce((s, g) => s + g.total, 0);

  const resetForm = () => {
    setName("");
    setPrice("");
    setEditingId(null);
  };

  const submit = () => {
    const n = cleanName(name);
    const p = parseFloat(price);
    if (!n) return Alert.alert("Name required", "Please enter a name.");
    if (isNaN(p) || p <= 0)
      return Alert.alert(
        "Invalid price",
        "Please enter a price greater than 0.",
      );

    if (editingId) {
      setItems((prev) =>
        prev.map((i) => (i.id === editingId ? { ...i, name: n, price: p } : i)),
      );
    } else {
      setItems((prev) => [
        { id: newId(), name: n, price: p, time: Date.now() },
        ...prev,
      ]);
    }
    resetForm();
    Keyboard.dismiss();
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setName(item.name);
    setPrice(String(item.price));
  };

  const confirmDelete = (item) => {
    Alert.alert(
      "Delete",
      `Delete "${item.name}" (${formatMoney(item.price)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (editingId === item.id) resetForm();
            setItems((prev) => prev.filter((i) => i.id !== item.id));
          },
        },
      ],
    );
  };

  // ---------- Monthly history ----------
  if (view === "history") {
    return (
      <View style={styles.container}>
        <View style={styles.topRow}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => setView("main")}
          >
            <Text style={styles.backText}>← Back</Text>
          </TouchableOpacity>
          <Text style={styles.topTitle}>Monthly History</Text>
          <View style={{ width: 60 }} />
        </View>

        <FlatList
          data={pastGroups}
          keyExtractor={(g) => String(g.key)}
          contentContainerStyle={{ paddingBottom: 12 }}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Text style={styles.emptyIcon}>🗓️</Text>
              <Text style={styles.empty}>No previous months yet</Text>
              <Text style={styles.emptySub}>
                When a month ends, its expenses will appear here.
              </Text>
            </View>
          }
          renderItem={({ item: g }) => {
            const open = openKey === g.key;
            return (
              <View style={styles.monthCard}>
                <TouchableOpacity
                  style={styles.monthHead}
                  activeOpacity={0.8}
                  onPress={() => setOpenKey(open ? null : g.key)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.monthName}>{g.label}</Text>
                    <Text style={styles.monthCount}>
                      {g.items.length} item{g.items.length === 1 ? "" : "s"}
                    </Text>
                  </View>
                  <Text style={styles.monthTotal}>{formatMoney(g.total)}</Text>
                  <Text style={styles.chevron}>{open ? "▲" : "▼"}</Text>
                </TouchableOpacity>

                {open &&
                  g.items.map((i) => (
                    <View key={i.id} style={styles.histRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.histName} numberOfLines={1}>
                          {i.name}
                        </Text>
                        <Text style={styles.rowTime}>{formatTime(i.time)}</Text>
                      </View>
                      <Text style={styles.histPrice}>
                        {formatMoney(i.price)}
                      </Text>
                    </View>
                  ))}
              </View>
            );
          }}
        />

        {pastGroups.length > 0 && (
          <View style={styles.totalBar}>
            <View>
              <Text style={styles.totalLabel}>All previous months</Text>
              <Text style={styles.totalCount}>
                {pastGroups.length} month{pastGroups.length === 1 ? "" : "s"}
              </Text>
            </View>
            <Text style={styles.totalValue}>{formatMoney(pastTotal)}</Text>
          </View>
        )}
      </View>
    );
  }

  // ---------- This month ----------
  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topRow}>
        <View style={{ paddingLeft: 6 }}>
          <Text style={styles.monthHeading}>{monthLabel(curKey)}</Text>
          <Text style={styles.monthSub}>This month</Text>
        </View>
        <TouchableOpacity
          style={styles.historyBtn}
          onPress={() => setView("history")}
        >
          <Text style={styles.historyIcon}>🕘</Text>
          <Text style={styles.historyText}>History</Text>
          {pastGroups.length > 0 && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{pastGroups.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.addCard}>
        <Text style={styles.cardTitle}>
          {editingId ? "Edit item" : "Add expense"}
        </Text>
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, { flex: 2 }]}
            placeholder="Name"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={setName}
          />
          <TextInput
            style={[styles.input, { flex: 1.2 }]}
            placeholder="Price"
            placeholderTextColor={colors.muted}
            keyboardType="numeric"
            value={price}
            onChangeText={setPrice}
          />
          <TouchableOpacity style={styles.addBtn} onPress={submit}>
            <Text style={styles.addBtnText}>{editingId ? "✓" : "+"}</Text>
          </TouchableOpacity>
          {editingId && (
            <TouchableOpacity style={styles.cancelBtn} onPress={resetForm}>
              <Text style={styles.cancelText}>✕</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <FlatList
        style={styles.list}
        data={currentItems}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyIcon}>💰</Text>
            <Text style={styles.empty}>No expenses this month</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            style={[styles.row, editingId === item.id && styles.rowEditing]}
            onPress={() => startEdit(item)}
            onLongPress={() => confirmDelete(item)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.rowTime}>{formatTime(item.time)}</Text>
            </View>
            <Text style={styles.rowPrice}>{formatMoney(item.price)}</Text>
            <TouchableOpacity
              style={styles.delBtn}
              onPress={() => confirmDelete(item)}
            >
              <Text style={styles.delText}>🗑</Text>
            </TouchableOpacity>
          </TouchableOpacity>
        )}
      />

      <View style={styles.totalBar}>
        <View>
          <Text style={styles.totalLabel}>Total · {MONTHS[curKey % 100]}</Text>
          <Text style={styles.totalCount}>
            {currentItems.length} item{currentItems.length === 1 ? "" : "s"}
          </Text>
        </View>
        <Text style={styles.totalValue}>{formatMoney(total)}</Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const shadow = {
  elevation: 3,
  shadowColor: "#0F172A",
  shadowOpacity: 0.08,
  shadowRadius: 8,
  shadowOffset: { width: 0, height: 3 },
};

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    topRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 10,
      paddingTop: 10,
    },
    monthHeading: { fontSize: 20, fontWeight: "800", color: colors.text },
    monthSub: { fontSize: 12, color: colors.muted, marginTop: 1 },
    historyBtn: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    historyIcon: { fontSize: 15 },
    historyText: {
      marginLeft: 6,
      color: colors.primary,
      fontWeight: "700",
      fontSize: 14,
    },
    badge: {
      marginLeft: 6,
      minWidth: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 5,
    },
    badgeText: { color: "#fff", fontSize: 11, fontWeight: "800" },

    backBtn: { paddingVertical: 8, paddingHorizontal: 6, width: 60 },
    backText: { color: colors.primary, fontWeight: "700", fontSize: 15 },
    topTitle: { fontSize: 18, fontWeight: "700", color: colors.text },

    addCard: {
      backgroundColor: colors.card,
      margin: 10,
      padding: 12,
      borderRadius: 16,
      ...shadow,
    },
    cardTitle: {
      fontSize: 14,
      fontWeight: "700",
      color: colors.muted,
      marginBottom: 8,
    },
    inputRow: { flexDirection: "row", alignItems: "center" },
    input: {
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      marginRight: 6,
      color: colors.text,
      fontSize: 15,
    },
    addBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.primary,
    },
    addBtnText: {
      color: "#fff",
      fontSize: 22,
      fontWeight: "700",
      marginTop: -2,
    },
    cancelBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 6,
      backgroundColor: colors.border,
    },
    cancelText: { color: colors.text, fontSize: 16 },
    list: { flex: 1 },
    emptyWrap: { alignItems: "center", marginTop: 30, paddingHorizontal: 30 },
    emptyIcon: { fontSize: 44 },
    empty: { color: colors.muted, marginTop: 6, fontSize: 15 },
    emptySub: {
      color: colors.muted,
      marginTop: 4,
      fontSize: 12,
      textAlign: "center",
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      marginHorizontal: 10,
      marginBottom: 8,
      paddingVertical: 11,
      paddingLeft: 14,
      paddingRight: 6,
      borderRadius: 14,
      borderWidth: 2,
      borderColor: "transparent",
      ...shadow,
    },
    rowEditing: { borderColor: colors.primary },
    rowName: { fontSize: 16, fontWeight: "600", color: colors.text },
    rowTime: { fontSize: 11, color: colors.muted, marginTop: 2 },
    rowPrice: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.primary,
      marginHorizontal: 8,
    },
    delBtn: { padding: 8 },
    delText: { fontSize: 17 },

    monthCard: {
      backgroundColor: colors.card,
      marginHorizontal: 10,
      marginTop: 10,
      borderRadius: 16,
      overflow: "hidden",
      ...shadow,
    },
    monthHead: { flexDirection: "row", alignItems: "center", padding: 14 },
    monthName: { fontSize: 17, fontWeight: "700", color: colors.text },
    monthCount: { fontSize: 12, color: colors.muted, marginTop: 2 },
    monthTotal: {
      fontSize: 17,
      fontWeight: "800",
      color: colors.primary,
      marginHorizontal: 10,
    },
    chevron: { color: colors.muted, fontSize: 12 },
    histRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 10,
      paddingHorizontal: 14,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    histName: { fontSize: 15, color: colors.text, fontWeight: "600" },
    histPrice: { fontSize: 15, fontWeight: "700", color: colors.text },

    totalBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 12,
    },
    totalLabel: { color: "#fff", fontSize: 15, fontWeight: "700" },
    totalCount: { color: "#DBEAFE", fontSize: 11, marginTop: 1 },
    totalValue: { color: "#fff", fontSize: 22, fontWeight: "800" },
  });
