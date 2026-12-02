import React, { useEffect, useState, useMemo } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Alert,
  Keyboard,
  Platform,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useTheme } from "./theme";
import { formatTime, newId } from "./lenDenLogic";

const STORAGE_KEY = "myapp_todo_v1";
const CHANNEL_ID = "reminders";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensurePermission() {
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
        name: "To Do reminders",
        importance: Notifications.AndroidImportance.HIGH,
        sound: "default",
      });
    }
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    const asked = await Notifications.requestPermissionsAsync();
    return !!asked.granted;
  } catch (e) {
    return false;
  }
}

async function scheduleReminder(title, when) {
  try {
    return await Notifications.scheduleNotificationAsync({
      content: { title: "To Do reminder", body: title, sound: "default" },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(when),
        channelId: CHANNEL_ID,
      },
    });
  } catch (e) {
    return null;
  }
}

async function cancelReminder(notifId) {
  if (!notifId) return;
  try {
    await Notifications.cancelScheduledNotificationAsync(notifId);
  } catch (e) {
    // ignore
  }
}

// Pick a date, then a time (Android native pickers)
function pickDateTime(initial, onPicked) {
  if (Platform.OS !== "android") {
    Alert.alert(
      "Not supported",
      "Reminder picker is available on Android in this version.",
    );
    return;
  }
  const base = initial
    ? new Date(initial)
    : new Date(Date.now() + 60 * 60 * 1000);
  DateTimePickerAndroid.open({
    value: base,
    mode: "date",
    minimumDate: new Date(),
    onChange: (e, date) => {
      if (e.type !== "set" || !date) return;
      DateTimePickerAndroid.open({
        value: date,
        mode: "time",
        is24Hour: false,
        onChange: (e2, time) => {
          if (e2.type !== "set" || !time) return;
          const final = new Date(date);
          final.setHours(time.getHours(), time.getMinutes(), 0, 0);
          onPicked(final.getTime());
        },
      });
    },
  });
}

export default function TodoScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [tasks, setTasks] = useState([]); // { id, title, done, remindAt, notifId }
  const [loaded, setLoaded] = useState(false);
  const [title, setTitle] = useState("");
  const [remindAt, setRemindAt] = useState(null);

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setTasks(JSON.parse(raw).tasks || []);
      } catch (e) {
        // start empty
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded)
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ tasks })).catch(
        () => {},
      );
  }, [tasks, loaded]);

  const addTask = async () => {
    const t = title.trim();
    if (!t) return Alert.alert("Task required", "Please write your task.");
    if (remindAt && remindAt <= Date.now()) {
      return Alert.alert(
        "Time passed",
        "Please choose a reminder time in the future.",
      );
    }

    let notifId = null;
    if (remindAt) {
      const ok = await ensurePermission();
      if (!ok) {
        Alert.alert(
          "Notifications off",
          "Allow notifications for this app in phone settings to get reminders.",
        );
      } else {
        notifId = await scheduleReminder(t, remindAt);
      }
    }
    setTasks((prev) => [
      { id: newId(), title: t, done: false, remindAt, notifId },
      ...prev,
    ]);
    setTitle("");
    setRemindAt(null);
    Keyboard.dismiss();
  };

  const toggleDone = async (task) => {
    if (!task.done) {
      await cancelReminder(task.notifId);
      setTasks((prev) =>
        prev.map((x) =>
          x.id === task.id ? { ...x, done: true, notifId: null } : x,
        ),
      );
    } else {
      let notifId = null;
      if (
        task.remindAt &&
        task.remindAt > Date.now() &&
        (await ensurePermission())
      ) {
        notifId = await scheduleReminder(task.title, task.remindAt);
      }
      setTasks((prev) =>
        prev.map((x) =>
          x.id === task.id ? { ...x, done: false, notifId } : x,
        ),
      );
    }
  };

  const confirmDelete = (task) => {
    Alert.alert("Delete", `Delete "${task.title}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          await cancelReminder(task.notifId);
          setTasks((prev) => prev.filter((x) => x.id !== task.id));
        },
      },
    ]);
  };

  const sorted = [...tasks].sort((a, b) => Number(a.done) - Number(b.done));
  const doneCount = tasks.filter((t) => t.done).length;
  const pending = tasks.length - doneCount;
  const progress = tasks.length ? doneCount / tasks.length : 0;

  const header = (
    <View>
      {/* Progress card */}
      <View style={styles.hero}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroTitle}>My Tasks</Text>
          <Text style={styles.heroSub}>
            {tasks.length === 0
              ? "Add your first task"
              : pending === 0
                ? "All done! 🎉"
                : `${pending} task${pending > 1 ? "s" : ""} left`}
          </Text>
          <View style={styles.track}>
            <View
              style={[styles.fill, { width: `${Math.round(progress * 100)}%` }]}
            />
          </View>
        </View>
        <View style={styles.percentCircle}>
          <Text style={styles.percentText}>{Math.round(progress * 100)}%</Text>
        </View>
      </View>

      {/* Add card */}
      <View style={styles.addCard}>
        <TextInput
          style={styles.input}
          placeholder="What do you need to do?"
          placeholderTextColor={colors.muted}
          value={title}
          onChangeText={setTitle}
          onSubmitEditing={addTask}
        />
        <View style={styles.formRow}>
          <TouchableOpacity
            style={[styles.chipBtn, remindAt && styles.chipBtnActive]}
            onPress={() => pickDateTime(remindAt, setRemindAt)}
          >
            <Text
              style={[
                styles.chipBtnText,
                remindAt && { color: colors.primary, fontWeight: "700" },
              ]}
              numberOfLines={1}
            >
              ⏰ {remindAt ? formatTime(remindAt) : "Add reminder"}
            </Text>
          </TouchableOpacity>
          {remindAt && (
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={() => setRemindAt(null)}
            >
              <Text style={styles.clearText}>✕</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.addBtn} onPress={addTask}>
            <Text style={styles.addBtnText}>Add</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <FlatList
        data={sorted}
        keyExtractor={(t) => t.id}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={header}
        contentContainerStyle={{ paddingBottom: 16 }}
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.empty}>No tasks yet</Text>
          </View>
        }
        renderItem={({ item }) => {
          const overdue =
            !item.done && item.remindAt && item.remindAt < Date.now();
          const accent = item.done
            ? colors.owed
            : overdue
              ? colors.danger
              : colors.primary;
          return (
            <TouchableOpacity
              activeOpacity={0.8}
              style={styles.row}
              onPress={() => toggleDone(item)}
              onLongPress={() => confirmDelete(item)}
            >
              <View style={[styles.accentBar, { backgroundColor: accent }]} />
              <View
                style={[
                  styles.check,
                  { borderColor: accent },
                  item.done && { backgroundColor: accent },
                ]}
              >
                {item.done && <Text style={styles.checkMark}>✓</Text>}
              </View>
              <View style={styles.middle}>
                <Text
                  style={[styles.taskTitle, item.done && styles.taskDone]}
                  numberOfLines={3}
                >
                  {item.title}
                </Text>
                {item.remindAt && (
                  <View
                    style={[
                      styles.timePill,
                      { backgroundColor: accent + "1A" },
                    ]}
                  >
                    <Text style={[styles.timePillText, { color: accent }]}>
                      ⏰ {formatTime(item.remindAt)}
                      {overdue ? " · passed" : ""}
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                style={styles.delBtn}
                onPress={() => confirmDelete(item)}
              >
                <Text style={styles.delText}>🗑</Text>
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />
    </View>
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

    hero: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.primary,
      marginHorizontal: 10,
      marginTop: 10,
      padding: 16,
      borderRadius: 18,
      ...shadow,
    },
    heroTitle: { color: "#fff", fontSize: 20, fontWeight: "800" },
    heroSub: { color: "#DBEAFE", fontSize: 13, marginTop: 2 },
    track: {
      height: 8,
      backgroundColor: "rgba(255,255,255,0.28)",
      borderRadius: 4,
      marginTop: 12,
      overflow: "hidden",
    },
    fill: { height: 8, backgroundColor: "#fff", borderRadius: 4 },
    percentCircle: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: "rgba(255,255,255,0.2)",
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 16,
    },
    percentText: { color: "#fff", fontSize: 17, fontWeight: "800" },

    addCard: {
      backgroundColor: colors.card,
      marginHorizontal: 10,
      marginTop: 12,
      marginBottom: 10,
      padding: 12,
      borderRadius: 16,
      ...shadow,
    },
    input: {
      backgroundColor: colors.background,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 11,
      color: colors.text,
      fontSize: 15,
    },
    formRow: { flexDirection: "row", alignItems: "center", marginTop: 10 },
    chipBtn: {
      flex: 1,
      backgroundColor: colors.background,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: "transparent",
      paddingHorizontal: 12,
      paddingVertical: 11,
    },
    chipBtnActive: {
      backgroundColor: colors.primary + "14",
      borderColor: colors.primary,
    },
    chipBtnText: { color: colors.muted, fontSize: 14 },
    clearBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 6,
      backgroundColor: colors.border,
    },
    clearText: { color: colors.text, fontSize: 15 },
    addBtn: {
      paddingHorizontal: 20,
      height: 42,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginLeft: 8,
      backgroundColor: colors.primary,
    },
    addBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },

    emptyWrap: { alignItems: "center", marginTop: 30 },
    emptyIcon: { fontSize: 44 },
    empty: { color: colors.muted, marginTop: 6, fontSize: 15 },

    row: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      marginHorizontal: 10,
      marginBottom: 8,
      paddingVertical: 12,
      paddingRight: 8,
      paddingLeft: 16,
      borderRadius: 14,
      overflow: "hidden",
      ...shadow,
    },
    accentBar: { position: "absolute", left: 0, top: 0, bottom: 0, width: 5 },
    check: {
      width: 26,
      height: 26,
      borderRadius: 13,
      borderWidth: 2,
      alignItems: "center",
      justifyContent: "center",
    },
    checkMark: { color: "#fff", fontSize: 15, fontWeight: "800" },
    middle: { flex: 1, marginHorizontal: 12 },
    taskTitle: { fontSize: 16, color: colors.text, fontWeight: "600" },
    taskDone: {
      textDecorationLine: "line-through",
      color: colors.muted,
      fontWeight: "400",
    },
    timePill: {
      alignSelf: "flex-start",
      borderRadius: 10,
      paddingHorizontal: 9,
      paddingVertical: 3,
      marginTop: 6,
    },
    timePillText: { fontSize: 12, fontWeight: "600" },
    delBtn: { padding: 8 },
    delText: { fontSize: 17 },
  });
