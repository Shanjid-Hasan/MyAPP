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
  ScrollView,
  BackHandler,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useTheme } from "./theme";
import { formatTime, newId } from "./lenDenLogic";

const STORAGE_KEY = "myapp_notes_v1";

// Keep-style note colors. Notes store the LIGHT value as their id; dark mode shows the matching dark shade.
const NOTE_PALETTE = [
  { light: "#FFFFFF", dark: "#1E293B" },
  { light: "#FEF3C7", dark: "#713F12" },
  { light: "#DCFCE7", dark: "#14532D" },
  { light: "#DBEAFE", dark: "#1E3A8A" },
  { light: "#FCE7F3", dark: "#831843" },
  { light: "#EDE9FE", dark: "#4C1D95" },
  { light: "#FFEDD5", dark: "#7C2D12" },
];
const NOTE_COLORS = NOTE_PALETTE.map((p) => p.light);

export default function NotesScreen() {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const { isDark } = useTheme();
  const shade = (lightHex) => {
    const p = NOTE_PALETTE.find((x) => x.light === lightHex) || NOTE_PALETTE[0];
    return isDark ? p.dark : p.light;
  };
  const [notes, setNotes] = useState([]); // { id, title, body, color, pinned, updated }
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null); // note object being edited (draft)

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) setNotes(JSON.parse(raw).notes || []);
      } catch (e) {
        // start empty
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (loaded)
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ notes })).catch(
        () => {},
      );
  }, [notes, loaded]);

  // Phone back button closes the editor (and saves) instead of leaving the app
  useEffect(() => {
    if (!editing) return undefined;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeEditor();
      return true;
    });
    return () => sub.remove();
  });

  const startNew = () =>
    setEditing({
      id: null,
      title: "",
      body: "",
      color: NOTE_COLORS[0],
      pinned: false,
      updated: Date.now(),
    });

  const closeEditor = () => {
    if (!editing) return;
    const title = editing.title.trim();
    const body = editing.body.trim();
    if (!title && !body) {
      // empty note: discard (if it was an existing note, delete it)
      if (editing.id)
        setNotes((prev) => prev.filter((n) => n.id !== editing.id));
    } else {
      const saved = {
        ...editing,
        title,
        body,
        updated: Date.now(),
        id: editing.id || newId(),
      };
      setNotes((prev) =>
        editing.id
          ? prev.map((n) => (n.id === saved.id ? saved : n))
          : [saved, ...prev],
      );
    }
    setEditing(null);
    Keyboard.dismiss();
  };

  const deleteEditing = () => {
    Alert.alert("Delete note", "Delete this note?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          if (editing.id)
            setNotes((prev) => prev.filter((n) => n.id !== editing.id));
          setEditing(null);
          Keyboard.dismiss();
        },
      },
    ]);
  };

  const confirmDelete = (note) => {
    Alert.alert(
      "Delete note",
      `Delete "${note.title || note.body.slice(0, 20)}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => setNotes((p) => p.filter((n) => n.id !== note.id)),
        },
      ],
    );
  };

  // ---------- Editor ----------
  if (editing) {
    return (
      <View
        style={[styles.container, { backgroundColor: shade(editing.color) }]}
      >
        <View style={styles.editorBar}>
          <TouchableOpacity style={styles.barBtn} onPress={closeEditor}>
            <Text style={styles.barBtnText}>← Done</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => setEditing({ ...editing, pinned: !editing.pinned })}
          >
            <Text
              style={[styles.iconText, !editing.pinned && { opacity: 0.35 }]}
            >
              📌
            </Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconBtn} onPress={deleteEditing}>
            <Text style={styles.iconText}>🗑</Text>
          </TouchableOpacity>
        </View>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: 16 }}
        >
          <TextInput
            style={styles.titleInput}
            placeholder="Title"
            placeholderTextColor={colors.muted}
            value={editing.title}
            onChangeText={(t) => setEditing({ ...editing, title: t })}
          />
          <TextInput
            style={styles.bodyInput}
            placeholder="Write your note..."
            placeholderTextColor={colors.muted}
            multiline
            textAlignVertical="top"
            autoFocus={!editing.id}
            value={editing.body}
            onChangeText={(t) => setEditing({ ...editing, body: t })}
          />
        </ScrollView>

        <View style={styles.colorBar}>
          {NOTE_COLORS.map((c) => (
            <TouchableOpacity
              key={c}
              onPress={() => setEditing({ ...editing, color: c })}
              style={[
                styles.swatch,
                { backgroundColor: shade(c) },
                editing.color === c && styles.swatchActive,
              ]}
            />
          ))}
        </View>
      </View>
    );
  }

  // ---------- List ----------
  const q = search.trim().toLowerCase();
  const visible = notes
    .filter(
      (n) =>
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q),
    )
    .sort(
      (a, b) => Number(b.pinned) - Number(a.pinned) || b.updated - a.updated,
    );

  const renderNote = ({ item }) => (
    <TouchableOpacity
      activeOpacity={0.85}
      style={[styles.card, { backgroundColor: shade(item.color) }]}
      onPress={() => setEditing({ ...item })}
      onLongPress={() => confirmDelete(item)}
    >
      {item.pinned && <Text style={styles.pin}>📌</Text>}
      {item.title ? (
        <Text style={styles.cardTitle} numberOfLines={2}>
          {item.title}
        </Text>
      ) : null}
      {item.body ? (
        <Text style={styles.cardBody} numberOfLines={item.title ? 6 : 8}>
          {item.body}
        </Text>
      ) : null}
      <Text style={styles.cardTime}>{formatTime(item.updated)}</Text>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.searchWrap}>
        <Text style={styles.searchIcon}>🔍</Text>
        <TextInput
          style={styles.searchInput}
          placeholder="Search notes"
          placeholderTextColor={colors.muted}
          value={search}
          onChangeText={setSearch}
        />
        {search ? (
          <TouchableOpacity onPress={() => setSearch("")}>
            <Text style={styles.searchClear}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <FlatList
        data={visible}
        keyExtractor={(n) => n.id}
        numColumns={2}
        columnWrapperStyle={{ paddingHorizontal: 6 }}
        contentContainerStyle={{ paddingBottom: 90 }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyIcon}>📝</Text>
            <Text style={styles.empty}>
              {q ? "No matching notes" : "No notes yet"}
            </Text>
          </View>
        }
        renderItem={renderNote}
      />

      <TouchableOpacity style={styles.fab} onPress={startNew}>
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>
    </View>
  );
}

const shadow = {
  elevation: 2,
  shadowColor: "#0F172A",
  shadowOpacity: 0.08,
  shadowRadius: 6,
  shadowOffset: { width: 0, height: 2 },
};

const makeStyles = (colors) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },

    searchWrap: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      margin: 10,
      paddingHorizontal: 14,
      borderRadius: 24,
      ...shadow,
    },
    searchIcon: { fontSize: 15, marginRight: 8 },
    searchInput: {
      flex: 1,
      paddingVertical: 10,
      color: colors.text,
      fontSize: 15,
    },
    searchClear: { color: colors.muted, fontSize: 16, padding: 4 },

    card: {
      flex: 1,
      margin: 4,
      padding: 12,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      minHeight: 90,
      maxWidth: "50%",
      ...shadow,
    },
    pin: { position: "absolute", top: 6, right: 8, fontSize: 12 },
    cardTitle: {
      fontSize: 16,
      fontWeight: "700",
      color: colors.text,
      marginBottom: 4,
      paddingRight: 14,
    },
    cardBody: { fontSize: 14, color: colors.text, lineHeight: 20 },
    cardTime: { fontSize: 10, color: colors.muted, marginTop: 8 },

    emptyWrap: { alignItems: "center", marginTop: 60 },
    emptyIcon: { fontSize: 44 },
    empty: { color: colors.muted, marginTop: 6, fontSize: 15 },

    fab: {
      position: "absolute",
      right: 18,
      bottom: 18,
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: colors.primary,
      alignItems: "center",
      justifyContent: "center",
      elevation: 6,
      shadowColor: "#000",
      shadowOpacity: 0.25,
      shadowRadius: 8,
      shadowOffset: { width: 0, height: 4 },
    },
    fabText: { color: "#fff", fontSize: 32, marginTop: -3 },

    editorBar: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 8,
      paddingVertical: 8,
    },
    barBtn: { paddingVertical: 8, paddingHorizontal: 8 },
    barBtnText: { color: colors.primary, fontWeight: "700", fontSize: 16 },
    iconBtn: { padding: 8 },
    iconText: { fontSize: 20 },
    titleInput: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
      paddingVertical: 8,
    },
    bodyInput: {
      fontSize: 16,
      color: colors.text,
      lineHeight: 24,
      minHeight: 300,
      paddingVertical: 8,
    },
    colorBar: {
      flexDirection: "row",
      justifyContent: "center",
      paddingVertical: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      backgroundColor: colors.card,
    },
    swatch: {
      width: 34,
      height: 34,
      borderRadius: 17,
      marginHorizontal: 5,
      borderWidth: 1,
      borderColor: "#CBD5E1",
    },
    swatchActive: { borderWidth: 3, borderColor: colors.primary },
  });
