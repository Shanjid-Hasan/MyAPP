import React, { useMemo, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Platform,
  StatusBar as RNStatusBar,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { ThemeProvider, useTheme } from "./theme";
import LenDenScreen from "./LenDenScreen";
import TodoScreen from "./TodoScreen";
import FinanceScreen from "./FinanceScreen";
import NotesScreen from "./NotesScreen";

const TABS = [
  { key: "todo", label: "To Do", icon: "✅" },
  { key: "lenden", label: "লেনদেন", icon: "🤝" },
  { key: "finance", label: "Finance", icon: "💰" },
  { key: "notes", label: "Notes", icon: "📝" },
];

function Main() {
  const { colors, isDark, toggle } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [tab, setTab] = useState("lenden");

  const renderScreen = () => {
    switch (tab) {
      case "lenden":
        return <LenDenScreen />;
      case "todo":
        return <TodoScreen />;
      case "finance":
        return <FinanceScreen />;
      case "notes":
        return <NotesScreen />;
      default:
        return null;
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <View style={styles.header}>
        <Text style={styles.headerText}>MyApp</Text>
        <TouchableOpacity style={styles.themeBtn} onPress={toggle}>
          <Text style={styles.themeIcon}>{isDark ? "☀️" : "🌙"}</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.body}>{renderScreen()}</View>

      <View style={styles.tabBar}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <TouchableOpacity
              key={t.key}
              style={styles.tab}
              onPress={() => setTab(t.key)}
            >
              <Text style={styles.tabIcon}>{t.icon}</Text>
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {t.label}
              </Text>
              {active && <View style={styles.activeBar} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <Main />
    </ThemeProvider>
  );
}

const makeStyles = (colors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop:
        Platform.OS === "android" ? RNStatusBar.currentHeight || 0 : 0,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 10,
      paddingHorizontal: 16,
      backgroundColor: colors.card,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerText: { fontSize: 20, fontWeight: "700", color: colors.primary },
    themeBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
    },
    themeIcon: { fontSize: 18 },
    body: { flex: 1 },
    tabBar: {
      flexDirection: "row",
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    tab: { flex: 1, alignItems: "center", paddingVertical: 8 },
    tabIcon: { fontSize: 20 },
    tabLabel: { fontSize: 12, color: colors.muted, marginTop: 2 },
    tabLabelActive: { color: colors.primary, fontWeight: "700" },
    activeBar: {
      position: "absolute",
      top: 0,
      height: 3,
      width: 36,
      backgroundColor: colors.primary,
      borderRadius: 2,
    },
  });
