import React, { useEffect, useRef, useState, useMemo } from "react";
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
} from "react-native";
import { useTheme } from "./theme";
import {
  loadData,
  saveData,
  applyDelta,
  cleanName,
  formatMoney,
  describeBalance,
  sideOf,
  newId,
} from "./lenDenLogic";
import HistoryView from "./HistoryView.js";

export default function LenDenScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const SIDE_INFO = {
    dena: { label: "দেনা (Dena)", sub: "Money I owe", color: colors.owe },
    lena: { label: "পাওনা (Paona)", sub: "Money owed to me", color: colors.owed },
  };
  const [balances, setBalances] = useState([]); // { id, name, balance } balance>0 = lena, <0 = dena
  const [history, setHistory] = useState([]);
  const [loaded, setLoaded] = useState(false);
  const [view, setView] = useState("dena"); // 'dena' | 'lena' | 'history'
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const [editingId, setEditingId] = useState(null);
  const [highlightId, setHighlightId] = useState(null);
  const timerRef = useRef(null);

  useEffect(() => {
    (async () => {
      const data = await loadData();
      setBalances(data.balances);
      setHistory(data.history);
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded) saveData(balances, history);
  }, [balances, history, loaded]);

  const side = view === "lena" ? "lena" : "dena";
  const info = SIDE_INFO[side];

  const items = balances
    .filter((b) => (side === "lena" ? b.balance > 0 : b.balance < 0))
    .map((b) => ({ ...b, amount: Math.abs(b.balance) }));
  const total = items.reduce((s, i) => s + i.amount, 0);
  const denaTotal = balances
    .filter((b) => b.balance < 0)
    .reduce((s, b) => s - b.balance, 0);
  const lenaTotal = balances
    .filter((b) => b.balance > 0)
    .reduce((s, b) => s + b.balance, 0);

  const resetForm = () => {
    setName("");
    setAmount("");
    setEditingId(null);
  };

  const switchView = (v) => {
    resetForm();
    setView(v);
  };

  const logHistory = (entry) =>
    setHistory((prev) => [
      { id: newId(), time: Date.now(), ...entry },
      ...prev,
    ]);

  // Show the changed row with a green (পাওনা) or red (দেনা) border for 2 seconds
  const highlight = (id, after) => {
    if (!id || after === 0) return;
    setView(after > 0 ? "lena" : "dena");
    setHighlightId(id);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setHighlightId(null), 2000);
  };

  const submit = () => {
    const n = cleanName(name);
    const a = parseFloat(amount);
    if (!n) return Alert.alert("Name required", "Please enter a name.");
    if (isNaN(a) || a <= 0)
      return Alert.alert(
        "Invalid amount",
        "Please enter an amount greater than 0.",
      );

    const delta = side === "lena" ? a : -a;

    if (editingId) {
      // UPDATE: replace the old entry with the new name/amount
      const old = balances.find((b) => b.id === editingId);
      if (!old) return resetForm();
      const without = balances.filter((b) => b.id !== editingId);
      const res = applyDelta(without, n, delta);
      setBalances(res.balances);
      logHistory({
        type: "update",
        side,
        name: n,
        oldName: old.name,
        oldAmount: Math.abs(old.balance),
        amount: a,
      });
      highlight(res.id, res.after);
    } else {
      // ADD: same name is merged; opposite side is netted
      const res = applyDelta(balances, n, delta);
      setBalances(res.balances);
      logHistory({
        type: "add",
        side,
        name: n,
        amount: a,
        balanceAfter: res.after,
      });

      highlight(res.id, res.after);
    }
    resetForm();
    Keyboard.dismiss();
  };

  const startEdit = (item) => {
    setEditingId(item.id);
    setName(item.name);
    setAmount(String(item.amount));
  };

  const confirmDelete = (item) => {
    Alert.alert(
      "Delete",
      `Delete "${item.name}" (${formatMoney(item.amount)})?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            if (editingId === item.id) resetForm();
            setBalances((prev) => prev.filter((b) => b.id !== item.id));
            logHistory({
              type: "delete",
              side: sideOf(item.balance),
              name: item.name,
              amount: item.amount,
            });
          },
        },
      ],
    );
  };

  const renderSegment = (key, amountValue) => {
    const active = view === key;
    const c = SIDE_INFO[key].color;
    return (
      <TouchableOpacity
        key={key}
        style={[styles.segment, active && { backgroundColor: c }]}
        onPress={() => switchView(key)}
      >
        <Text style={[styles.segmentLabel, active && styles.segmentTextActive]}>
          {SIDE_INFO[key].label}
        </Text>
        <Text
          style={[styles.segmentAmount, active && styles.segmentTextActive]}
        >
          {formatMoney(amountValue)}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.topRow}>
        <View style={styles.segmentWrap}>
          {renderSegment("dena", denaTotal)}
          {renderSegment("lena", lenaTotal)}
        </View>
        <TouchableOpacity
          style={[
            styles.historyBtn,
            view === "history" && { backgroundColor: colors.primary },
          ]}
          onPress={() => switchView(view === "history" ? "dena" : "history")}
        >
          <Text style={styles.historyIcon}>🕘</Text>
        </TouchableOpacity>
      </View>

      {view === "history" ? (
        <HistoryView
          history={history}
          onBack={() => switchView("dena")}
          onClear={() => setHistory([])}
        />
      ) : (
        <View style={styles.content}>
          <View style={[styles.sectionHeader, { borderLeftColor: info.color }]}>
            <Text style={[styles.sectionTitle, { color: info.color }]}>
              {info.label}
            </Text>
            <Text style={styles.sectionSub}>
              {editingId ? "Editing — tap ✓ to save" : info.sub}
            </Text>
          </View>

          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, { flex: 2 }]}
              placeholder="Name"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
            />
            <TextInput
              style={[styles.input, { flex: 1.3 }]}
              placeholder="Amount"
              placeholderTextColor={colors.muted}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
            <TouchableOpacity
              style={[styles.addBtn, { backgroundColor: info.color }]}
              onPress={submit}
            >
              <Text style={styles.addBtnText}>{editingId ? "✓" : "+"}</Text>
            </TouchableOpacity>
            {editingId && (
              <TouchableOpacity style={styles.cancelBtn} onPress={resetForm}>
                <Text style={styles.cancelBtnText}>✕</Text>
              </TouchableOpacity>
            )}
          </View>

          <FlatList
            style={styles.list}
            data={items}
            keyExtractor={(i) => i.id}
            keyboardShouldPersistTaps="handled"
            ListEmptyComponent={
              <Text style={styles.empty}>No entries yet</Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[
                  styles.row,
                  editingId === item.id && styles.rowEditing,
                  highlightId === item.id && {
                    borderColor: info.color,
                    borderWidth: 3,
                  },
                ]}
                onPress={() => startEdit(item)}
                onLongPress={() => confirmDelete(item)}
              >
                <Text style={styles.rowName} numberOfLines={1}>
                  {item.name}
                </Text>
                <Text style={[styles.rowAmount, { color: info.color }]}>
                  {formatMoney(item.amount)}
                </Text>
                <TouchableOpacity
                  style={styles.delBtn}
                  onPress={() => confirmDelete(item)}
                >
                  <Text style={styles.delText}>🗑</Text>
                </TouchableOpacity>
              </TouchableOpacity>
            )}
          />

          <View style={[styles.totalBar, { backgroundColor: info.color }]}>
            <Text style={styles.totalLabel}>Total {info.label}</Text>
            <Text style={styles.totalValue}>{formatMoney(total)}</Text>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    topRow: { flexDirection: "row", alignItems: "center", padding: 8 },
    segmentWrap: {
      flex: 1,
      flexDirection: "row",
      backgroundColor: colors.card,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 3,
    },
    segment: {
      flex: 1,
      alignItems: "center",
      paddingVertical: 6,
      borderRadius: 9,
    },
    segmentLabel: { fontSize: 16, fontWeight: "700", color: colors.text },
    segmentAmount: { fontSize: 11, color: colors.muted, marginTop: 1 },
    segmentTextActive: { color: "#fff" },
    historyBtn: {
      marginLeft: 8,
      width: 48,
      height: 48,
      borderRadius: 12,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    historyIcon: { fontSize: 22 },
    content: { flex: 1 },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "baseline",
      paddingHorizontal: 12,
      paddingVertical: 4,
      borderLeftWidth: 4,
      marginLeft: 8,
      marginBottom: 6,
    },
    sectionTitle: { fontSize: 18, fontWeight: "700" },
    sectionSub: { marginLeft: 8, color: colors.muted, fontSize: 12 },
    inputRow: {
      flexDirection: "row",
      paddingHorizontal: 8,
      alignItems: "center",
    },
    input: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 8,
      paddingHorizontal: 10,
      paddingVertical: 8,
      marginRight: 6,
      color: colors.text,
    },
    addBtn: {
      width: 40,
      height: 40,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    addBtnText: {
      color: "#fff",
      fontSize: 22,
      fontWeight: "700",
      marginTop: -2,
    },
    cancelBtn: {
      width: 40,
      height: 40,
      borderRadius: 8,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 6,
      backgroundColor: colors.border,
    },
    cancelBtnText: { color: colors.text, fontSize: 16 },
    list: { flex: 1, marginTop: 8 },
    empty: { textAlign: "center", color: colors.muted, marginTop: 24 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      marginHorizontal: 8,
      marginBottom: 5,
      paddingHorizontal: 10,
      paddingVertical: 10,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    rowEditing: { borderColor: colors.primary },
    rowName: { flex: 1, color: colors.text, fontSize: 15 },
    rowAmount: { fontWeight: "700", marginHorizontal: 8 },
    delBtn: { padding: 4 },
    delText: { fontSize: 16 },
    totalBar: {
      flexDirection: "row",
      justifyContent: "space-between",
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    totalLabel: { color: "#fff", fontWeight: "600" },
    totalValue: { color: "#fff", fontWeight: "700", fontSize: 16 },
  });
