import React, { useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
} from "react-native";
import { useTheme } from "./theme";
import { formatMoney, formatTime, describeBalance } from "./lenDenLogic";

const sideLabel = (side) => (side === "lena" ? "পাওনা" : "দেনা");

export default function HistoryView({ history, onBack, onClear }) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const TYPE_INFO = {
    add: { label: "Added", icon: "➕", color: colors.owed },
    update: { label: "Updated", icon: "🔄", color: colors.primary },
    delete: { label: "Deleted", icon: "🗑️", color: colors.danger },
  };
  const confirmClear = () => {
    if (history.length === 0) return;
    Alert.alert(
      "Clear history",
      "Delete all history records? Your balances will not change.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Clear", style: "destructive", onPress: onClear },
      ],
    );
  };

  const renderItem = ({ item: h }) => {
    const info = TYPE_INFO[h.type] || TYPE_INFO.add;
    const renamed = h.type === "update" && h.oldName && h.oldName !== h.name;
    return (
      <View style={styles.row}>
        <View style={[styles.badge, { backgroundColor: info.color + "22" }]}>
          <Text style={styles.badgeIcon}>{info.icon}</Text>
        </View>

        <View style={styles.middle}>
          <Text style={styles.name} numberOfLines={1}>
            {renamed ? `${h.oldName} → ${h.name}` : h.name}
          </Text>
          <Text style={styles.meta}>
            <Text style={{ color: info.color, fontWeight: "700" }}>
              {info.label}
            </Text>
            {" · "}
            {sideLabel(h.side)}
          </Text>
          {h.type === "add" && h.balanceAfter != null && (
            <Text style={styles.note}>
              {describeBalance(h.name, h.balanceAfter)}
            </Text>
          )}
          <Text style={styles.time}>{formatTime(h.time)}</Text>
        </View>

        <View style={styles.right}>
          {h.type === "update" ? (
            <>
              <Text style={styles.oldAmount}>{formatMoney(h.oldAmount)}</Text>
              <Text style={[styles.amount, { color: info.color }]}>
                → {formatMoney(h.amount)}
              </Text>
            </>
          ) : (
            <Text style={[styles.amount, { color: info.color }]}>
              {formatMoney(h.amount)}
            </Text>
          )}
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Text style={styles.backText}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.title}>History</Text>
        <TouchableOpacity style={styles.clearBtn} onPress={confirmClear}>
          <Text style={styles.clearText}>Clear</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={history}
        keyExtractor={(h) => h.id}
        contentContainerStyle={{ paddingBottom: 12 }}
        ListEmptyComponent={<Text style={styles.empty}>No history yet</Text>}
        renderItem={renderItem}
      />
    </View>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    topRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    backBtn: { paddingVertical: 6, paddingRight: 12 },
    backText: { color: colors.primary, fontWeight: "700", fontSize: 15 },
    title: { fontSize: 18, fontWeight: "700", color: colors.text },
    clearBtn: { paddingVertical: 6, paddingLeft: 12 },
    clearText: { color: colors.danger, fontWeight: "700", fontSize: 15 },
    empty: { textAlign: "center", color: colors.muted, marginTop: 40 },
    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      marginHorizontal: 8,
      marginBottom: 6,
      padding: 10,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
    },
    badge: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
    },
    badgeIcon: { fontSize: 18 },
    middle: { flex: 1, marginHorizontal: 10 },
    name: { fontSize: 15, fontWeight: "600", color: colors.text },
    meta: { fontSize: 12, color: colors.muted, marginTop: 2 },
    note: { fontSize: 12, color: colors.muted, marginTop: 2 },
    time: { fontSize: 11, color: colors.muted, marginTop: 3 },
    right: { alignItems: "flex-end" },
    oldAmount: {
      fontSize: 12,
      color: colors.muted,
      textDecorationLine: "line-through",
    },
    amount: { fontSize: 15, fontWeight: "700" },
  });
