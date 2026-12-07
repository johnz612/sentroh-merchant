import Ionicons from "@expo/vector-icons/Ionicons";
import { useFocusEffect, useNavigation, useRouter } from "expo-router";
import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Animated, Dimensions, FlatList, Modal, Pressable, RefreshControl, ScrollView, Switch, View } from "react-native";
import { Text, TextInput } from "@/components/AppText";
import { SafeAreaView } from "react-native-safe-area-context";

import { ProductImage } from "@/components/ProductImage";
import { useLoader, useStore } from "@/components/hooks";
import { Body, Button, Card, Chip, Empty, Loading, Notice, s, Skeleton } from "@/components/ui";
import { cached, prefetch, updateCached } from "@/lib/cache";
import { money, WHY_HIDDEN } from "@/lib/format";
import { C } from "@/lib/theme";

const VIEWS = [
  ["ALL", "All products", "albums-outline"],
  ["ON_SALE", "On sale", "checkmark-circle-outline"],
  ["OFF", "Off", "remove-circle-outline"],
  ["SOLD_OUT_TODAY", "Sold out today", "time-outline"],
  ["OUT_OF_STOCK", "Out of stock", "cube-outline"],
  ["HIDDEN_BY_SENTROH", "Hidden by Sentroh", "eye-off-outline"],
];


const ProductRow = memo(function ProductRow({ p, onToggle, onOpen, onPrefetch, toggling, selecting, selected, onSelect }) {
  return (
    <Pressable onPress={() => (selecting ? onSelect(p.id) : onOpen(p.id))} onPressIn={() => !selecting && onPrefetch(p.id)}
      onLongPress={() => onSelect(p.id)} delayLongPress={350} accessibilityRole="button">
      <View style={[s.card, s.row, { paddingVertical: 10, paddingLeft: 4 }, selected ? { borderColor: C.ink, borderWidth: 2 } : null]}>
        <Pressable onPress={() => onSelect(p.id)} hitSlop={8} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}
          accessibilityLabel={`Select ${p.displayName || p.name}`} style={{ padding: 8, marginRight: 2 }}>
          <Ionicons name={selected ? "checkbox" : "square-outline"} size={24} color={selected ? C.ink : C.inkSoft} />
        </Pressable>
        {p.thumbnailUrl || p.imageUrl
          ? <ProductImage uri={p.thumbnailUrl || p.imageUrl} style={{ width: 52, height: 52, borderRadius: 8, marginRight: 12 }} recyclingKey={p.id} transition={100} />
          : <View style={{ width: 52, height: 52, borderRadius: 8, marginRight: 12, backgroundColor: C.paper, alignItems: "center", justifyContent: "center" }}><Ionicons name="image-outline" size={22} color={C.inkSoft} /></View>}
        <View style={{ flex: 1 }}>
          <Text style={[s.body, { fontWeight: "600" }]} numberOfLines={2}>{p.displayName || p.name}</Text>
          <Text style={s.sub}>
            {money(p.price)}, {p.trackStock ? `${p.stockQty}${p.stockUnit === "KG" ? " kg" : ""} in stock` : "stock not counted"}{p.managedByPos ? ", from POS" : ""}
          </Text>
          {!p.shownToCustomers && p.onSale ? <Text style={[s.sub, { color: p.hiddenReason === "HIDDEN_BY_SENTROH" ? C.red : C.mangoInk }]}>Customers can't see it: {WHY_HIDDEN[p.hiddenReason] || "hidden"}</Text> : null}
          {p.missingForSale?.length ? (
            <Text style={[s.sub, { color: C.mangoInk }]}>
              Needs {p.missingForSale.map((m) => (m === "PHOTO" ? "a photo" : "a menu section")).join(" and ")} before it can be on sale
            </Text>
          ) : null}
          {p.hiddenReason === "HIDDEN_BY_SENTROH" && p.hiddenBySentrohReason ? <Text style={[s.sub, { color: C.red }]}>{p.hiddenBySentrohReason}</Text> : null}
        </View>
        <Switch value={p.onSale} onValueChange={(v) => onToggle(p, v)} disabled={toggling || selecting}
          trackColor={{ true: C.teal, false: "#CFCFCA" }} thumbColor="#fff" accessibilityLabel={`On sale: ${p.name}`} />
      </View>
    </Pressable>
  );
});

/**
 * Side panel (slides in from the left, tap outside to hide): which products to show, and
 * product tools such as turning a whole POS group on. Kept apart from the product list so
 * these never look like the categories customers browse.
 */
function ProductsPanel({ open, view, onView, onClose, onPosGroups }) {
  const width = Math.min(320, Dimensions.get("window").width * 0.82);
  const x = useRef(new Animated.Value(-width)).current;
  useEffect(() => {
    if (open) Animated.timing(x, { toValue: 0, duration: 180, useNativeDriver: true }).start();
    else x.setValue(-width);
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const Row = ({ label, sub, icon, active, onPress }) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: !!active }}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", paddingVertical: 12, paddingHorizontal: 16,
        backgroundColor: active ? C.mangoWash : pressed ? C.soft : "transparent", borderRadius: 10 })}>
      <Ionicons name={icon} size={20} color={C.ink} style={{ marginRight: 12 }} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: 16, fontWeight: active ? "800" : "600", color: C.ink }}>{label}</Text>
        {sub ? <Text style={[s.sub, { fontSize: 13 }]}>{sub}</Text> : null}
      </View>
      {active ? <Ionicons name="checkmark" size={20} color={C.ink} /> : null}
    </Pressable>
  );

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, flexDirection: "row" }}>
        <Animated.View style={{ width, backgroundColor: C.surface, transform: [{ translateX: x }], elevation: 8 }}>
          <SafeAreaView style={{ flex: 1 }}>
            <ScrollView contentContainerStyle={{ padding: 8, paddingTop: 16 }}>
              <Text style={[s.label, { paddingHorizontal: 16, marginBottom: 4 }]}>SHOW</Text>
              {VIEWS.map(([v, label, icon]) => (
                <Row key={v} label={label} icon={icon} active={view === v} onPress={() => { onView(v); onClose(); }} />
              ))}
              <View style={{ height: 1, backgroundColor: C.line, marginVertical: 12, marginHorizontal: 16 }} />
              <Text style={[s.label, { paddingHorizontal: 16, marginBottom: 4 }]}>TOOLS</Text>
              <Row label="Turn on by POS group" sub="Many POS groups at once (only items with stock)" icon="layers-outline"
                onPress={() => { onClose(); onPosGroups(); }} />
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
        <Pressable style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.35)" }} onPress={onClose} accessibilityLabel="Hide panel" />
      </View>
    </Modal>
  );
}

/** Groups never ticked by default: age-restricted (no 18+ check yet). */
const AGE_RESTRICTED = /cigar|tobacco|vape|alcoholic|liquor|wine|beer|\bgin\b|rum\b|brandy/i;

/**
 * Turn many POS groups on at once: every group is ticked except age-restricted ones, then one
 * button turns on the in-stock items of all ticked groups. Each group can also be turned off.
 */
function CategorySheet({ open, onClose, call, onDone }) {
  const cats = useLoader(() => (open ? call("/categories") : Promise.resolve(null)), [open]);
  const [ticked, setTicked] = useState(null); // Set of group ids
  const [busy, setBusy] = useState(null); // group id, or "MANY"
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const groups = cats.data?.posCategories || [];

  useEffect(() => {
    if (open && cats.data && ticked === null) setTicked(new Set(groups.filter((g) => !AGE_RESTRICTED.test(g.name)).map((g) => g.id)));
    if (!open) { setTicked(null); setProgress(null); }
  }, [open, cats.data]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!open) return null;

  const tick = (id) => setTicked((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const chosen = groups.filter((g) => ticked?.has(g.id));

  async function turnOnMany() {
    setBusy("MANY"); setError(null);
    let changed = 0;
    try {
      for (let i = 0; i < chosen.length; i++) {
        setProgress(`${i + 1} of ${chosen.length}: ${chosen[i].name}`);
        const json = await call("/products/on-sale", { method: "POST", body: { onSale: true, posCategoryId: chosen[i].id, onlyInStock: true } });
        changed += json.result.changed || 0;
      }
      onDone(`${changed} product${changed === 1 ? "" : "s"} turned on in ${chosen.length} group${chosen.length === 1 ? "" : "s"}.`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null); setProgress(null);
      cats.reload();
    }
  }

  async function turnOff(cat) {
    setBusy(cat.id); setError(null);
    try {
      const json = await call("/products/on-sale", { method: "POST", body: { onSale: false, posCategoryId: cat.id } });
      onDone(`${cat.name}: ${json.result.changed} product${json.result.changed === 1 ? "" : "s"} turned off.`);
      cats.reload();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: C.paper }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 24 }}>
          <Text style={s.title}>Turn on by POS group</Text>
          <Body muted style={{ marginBottom: 8 }}>Tick the groups to sell on Sentroh. Only items with stock are turned on. Cigarettes and alcohol are not ticked: they need an age check first.</Body>
          <View style={[s.row, { marginBottom: 8 }]}>
            <Chip label="Tick all" onPress={() => setTicked(new Set(groups.map((g) => g.id)))} />
            <Chip label="Untick all" onPress={() => setTicked(new Set())} />
          </View>
          <Notice error={error || cats.error} />
          {!cats.data ? <Loading /> : groups.length === 0 ? <Empty title="No POS groups">Your products are not from Hatid POS.</Empty> : groups.map((c) => {
            const on = ticked?.has(c.id);
            return (
              <Pressable key={c.id} onPress={() => tick(c.id)} accessibilityRole="checkbox" accessibilityState={{ checked: !!on }}
                style={[s.card, s.row, { paddingVertical: 10 }]}>
                <Ionicons name={on ? "checkbox" : "square-outline"} size={24} color={C.ink} style={{ marginRight: 10 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[s.body, { fontWeight: "700" }]}>{c.name}{AGE_RESTRICTED.test(c.name) ? "  (18+)" : ""}</Text>
                  <Text style={s.sub}>{c.onSaleCount} of {c.productCount} on sale</Text>
                </View>
                {c.onSaleCount > 0 ? (
                  <Pressable onPress={() => turnOff(c)} disabled={!!busy} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Turn all ${c.name} off`}>
                    <Text style={{ color: C.red, fontWeight: "700" }}>{busy === c.id ? "…" : "Turn off"}</Text>
                  </Pressable>
                ) : null}
              </Pressable>
            );
          })}
        </ScrollView>
        <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface }}>
          {progress ? <Text style={[s.sub, { marginBottom: 6 }]}>Turning on {progress}…</Text> : null}
          <Button title={`Turn on in-stock items (${chosen.length} group${chosen.length === 1 ? "" : "s"})`}
            busy={busy === "MANY"} disabled={!chosen.length || !!busy} onPress={turnOnMany} />
          <Button title="Done" kind="secondary" style={{ marginTop: 8 }} disabled={busy === "MANY"} onPress={onClose} />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

export default function Products() {
  const router = useRouter();
  const navigation = useNavigation();
  const { storeId, call, canEdit, keyFor } = useStore();
  const [view, setView] = useState("ALL");
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [items, setItems] = useState(() => cached(keyFor("/products", { view: "ALL", search: "", page: 1, limit: 40 }))?.products || []);
  const [toggling, setToggling] = useState(null);
  const [failure, setFailure] = useState(null);
  const [categories, setCategories] = useState(false);
  const [panel, setPanel] = useState(false);
  const [selected, setSelected] = useState(() => new Set());
  // "Select all": every product matching the filter and search, loaded or not (the server
  // finds them). Unticking one then leaves it out (except).
  const [allMatching, setAllMatching] = useState(false);
  const [except, setExcept] = useState(() => new Set());
  const selecting = allMatching || selected.size > 0;
  const isSelected = (id) => (allMatching ? !except.has(id) : selected.has(id));
  const [bulkBusy, setBulkBusy] = useState(false);
  // Result of a bulk change: stays on screen long enough to read (a toast is gone too fast).
  const [result, setResult] = useState(null);
  // Closes by itself after 30 seconds; ✕ closes it sooner.
  useEffect(() => {
    if (!result) return undefined;
    const t = setTimeout(() => setResult(null), 30000);
    return () => clearTimeout(t);
  }, [result]);
  const select = useCallback((id) => {
    if (allMatching) return setExcept((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
    setSelected((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  }, [allMatching]);
  const endSelect = () => { setSelected(new Set()); setAllMatching(false); setExcept(new Set()); };
  useEffect(() => { endSelect(); }, [view, query, storeId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function bulkOnSale(onSale) {
    setBulkBusy(true); setFailure(null);
    if (allMatching) {
      try {
        const json = await call("/products/on-sale/matching", { method: "POST", body: { onSale, view, search: query, onlyInStock: true, exceptIds: [...except] } });
        const r = json.result || {};
        const skipped = [
          r.skippedNoStock ? `${r.skippedNoStock} with no stock` : null,
          r.skippedAgeRestricted ? `${r.skippedAgeRestricted} cigarettes/alcohol (18+)` : null,
          r.skippedNotReady ? `${r.skippedNotReady} dishes not ready` : null,
        ].filter(Boolean);
        setResult({
          title: `${(r.changed ?? 0).toLocaleString()} product${r.changed === 1 ? "" : "s"} turned ${onSale ? "on" : "off"}`,
          lines: skipped.length ? [`Left off: ${skipped.join(", ")}.`, r.skippedNoStock ? "Items with no stock can be turned on when they are restocked (☰ → Off)." : null].filter(Boolean) : [],
        });
        endSelect();
        setPage(1); reload();
      } catch (err) {
        setFailure(err);
      } finally {
        setBulkBusy(false);
      }
      return;
    }
    const ids = [...selected];
    try {
      let changed = 0;
      for (let i = 0; i < ids.length; i += 500) {
        const json = await call("/products/on-sale", { method: "POST", body: { onSale, productIds: ids.slice(i, i + 500) } });
        changed += json.result?.changed ?? 0;
      }
      setResult({ title: `${changed.toLocaleString()} product${changed === 1 ? "" : "s"} turned ${onSale ? "on" : "off"}`, lines: [] });
      endSelect();
      setPage(1); reload();
    } catch (err) {
      setFailure(err);
    } finally {
      setBulkBusy(false);
    }
  }
  const viewLabel = VIEWS.find(([v]) => v === view)?.[1];

  useEffect(() => { const t = setTimeout(() => setQuery(search.trim()), 350); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setPage(1); }, [view, query, storeId]);

  const listQuery = (n) => ({ view, search: query, page: n, limit: 40 });
  const { data, error, loading, refreshing, reload, refresh } = useLoader(
    () => call("/products", { query: listQuery(page) }), [storeId, view, query, page],
    { key: keyFor("/products", listQuery(page)) },
  );
  const total = data?.pagination?.total ?? items.length;
  const selectedCount = allMatching ? Math.max(0, total - except.size) : selected.size;

  const shownOnce = useRef(false);
  useEffect(() => {
    if (!data) return;
    shownOnce.current = true;
    setItems((prev) => {
      if (page === 1) return data.products;
      const seen = new Set(prev.map((x) => x.id));
      return [...prev, ...data.products.filter((p) => !seen.has(p.id))];
    });
    // Fetch the next page ahead so scrolling never waits.
    if (data.pagination?.hasNextPage) prefetch(keyFor("/products", listQuery(page + 1)), () => call("/products", { query: listQuery(page + 1) }));
  }, [data, page]); // eslint-disable-line react-hooks/exhaustive-deps

  // Back from a product that was changed: its list copy was dropped, so load page 1 again.
  useFocusEffect(useCallback(() => {
    if (!shownOnce.current || cached(keyFor("/products", listQuery(1))) !== undefined) return;
    if (page === 1) reload(); else setPage(1);
  }, [storeId, view, query, page])); // eslint-disable-line react-hooks/exhaustive-deps

  const openProduct = useCallback((id) => router.push(`/product/${id}`), [router]);
  const loadProduct = useCallback((id) => prefetch(keyFor(`/products/${id}`), () => call(`/products/${id}`), { maxAgeMs: 15000 }), [storeId]); // eslint-disable-line react-hooks/exhaustive-deps

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => canEdit ? (
        <Pressable onPress={() => router.push("/product/new")} style={{ marginRight: 16 }} accessibilityLabel="Add a product">
          <Ionicons name="add-circle" size={30} color={C.teal} />
        </Pressable>
      ) : null,
    });
  }, [navigation, canEdit, router]);

  const toggle = useCallback(async (p, onSale) => {
    setToggling(p.id); setFailure(null);
    setItems((prev) => prev.map((x) => (x.id === p.id ? { ...x, onSale } : x)));
    try {
      await call("/products/on-sale", { method: "POST", body: { onSale, productIds: [p.id] } });
      // Keep the phone's copy in step, so the list doesn't flip back when reopened.
      for (let n = 1; n <= page; n++) {
        updateCached(keyFor("/products", listQuery(n)), (d) => ({ ...d, products: d.products.map((x) => (x.id === p.id ? { ...x, onSale } : x)) }));
      }
    } catch (err) {
      setItems((prev) => prev.map((x) => (x.id === p.id ? { ...x, onSale: !onSale } : x)));
      setFailure(err);
    } finally {
      setToggling(null);
    }
  }, [storeId, view, query, page]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <View style={{ flex: 1 }}>
      <View style={{ paddingHorizontal: 16, paddingTop: 12, flexDirection: "row", alignItems: "center", marginBottom: 8 }}>
        <Pressable onPress={() => setPanel(true)} accessibilityRole="button" accessibilityLabel={`Show and tools. Now showing: ${viewLabel}`}
          hitSlop={6} style={({ pressed }) => ({ width: 48, height: 48, borderRadius: 12, marginRight: 8, alignItems: "center", justifyContent: "center",
            backgroundColor: view === "ALL" ? C.soft : C.mango, opacity: pressed ? 0.7 : 1 })}>
          <Ionicons name="menu" size={24} color={C.ink} />
        </Pressable>
        <TextInput placeholder="Search products" placeholderTextColor={C.inkSoft} value={search} onChangeText={setSearch} style={[s.input, { flex: 1, marginBottom: 0 }]} returnKeyType="search" />
      </View>
      {items.length ? (
        <View style={[s.row, { paddingHorizontal: 20, paddingBottom: 6, justifyContent: "space-between" }]}>
          <Text style={[s.sub, { flex: 1, fontWeight: selecting ? "800" : "400", color: selecting ? C.ink : C.inkSoft }]}>
            {selecting ? `${selectedCount.toLocaleString()} selected${allMatching ? (view === "ALL" && !query ? " (all products)" : " (all shown)") : ""}` : "Tick products to turn many on or off"}
          </Text>
          <Pressable hitSlop={10} accessibilityRole="button"
            onPress={() => (allMatching ? endSelect() : (setSelected(new Set()), setExcept(new Set()), setAllMatching(true)))}>
            <Text style={{ color: C.ink, fontWeight: "700", textDecorationLine: "underline" }}>
              {allMatching ? "Clear" : `Select all (${total.toLocaleString()})`}
            </Text>
          </Pressable>
        </View>
      ) : null}
      {view !== "ALL" ? (
        <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: "row" }}>
          <Chip label={`Showing: ${viewLabel}  ✕`} active onPress={() => setView("ALL")} />
        </View>
      ) : null}
      <View style={{ paddingHorizontal: 16 }}>
        {result ? (
          <View style={{ backgroundColor: C.greenWash, borderRadius: 12, padding: 12, marginBottom: 8, flexDirection: "row" }} accessibilityLiveRegion="polite">
            <Ionicons name="checkmark-circle" size={22} color={C.green} style={{ marginRight: 8, marginTop: 1 }} />
            <View style={{ flex: 1 }}>
              <Text style={[s.body, { fontWeight: "800", color: C.green }]}>{result.title}</Text>
              {result.lines.map((l) => <Text key={l} style={[s.sub, { color: C.ink, marginTop: 2 }]}>{l}</Text>)}
            </View>
            <Pressable onPress={() => setResult(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
              <Ionicons name="close" size={22} color={C.ink} />
            </Pressable>
          </View>
        ) : null}
        <Notice error={failure || error} />
      </View>
      {loading && items.length === 0 ? <Skeleton rows={8} what="Loading products" /> : (
        <FlatList
          data={items}
          keyExtractor={(p) => p.id}
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 40 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => (page === 1 ? refresh() : setPage(1))} tintColor={C.teal} />}
          extraData={[selected, allMatching, except]}
          renderItem={({ item }) => <ProductRow p={item} toggling={toggling === item.id} onToggle={toggle} onPrefetch={loadProduct} onOpen={openProduct}
            selecting={selecting} selected={isSelected(item.id)} onSelect={select} />}
          initialNumToRender={12}
          maxToRenderPerBatch={12}
          windowSize={9}
          removeClippedSubviews
          onEndReached={() => { if (data?.pagination?.hasNextPage && !loading) setPage((n) => n + 1); }}
          onEndReachedThreshold={0.4}
          ListFooterComponent={loading && !data && items.length > 0 ? <Loading what="Loading more" /> : null}
          ListEmptyComponent={<Empty title={query ? "No products match" : "No products here"}>{canEdit && !query ? "Tap + to add your first product." : null}</Empty>}
        />
      )}
      {selecting ? (
        <View style={[s.row, { padding: 12, borderTopWidth: 1, borderTopColor: C.line, backgroundColor: C.surface }]}>
          <Button title={`Turn on (${selectedCount.toLocaleString()})`} style={{ flex: 1, marginRight: 8 }} busy={bulkBusy} disabled={!selectedCount || bulkBusy} onPress={() => bulkOnSale(true)} />
          <Button title="Turn off" kind="secondary" style={{ flex: 1, marginRight: 8 }} disabled={!selectedCount || bulkBusy} onPress={() => bulkOnSale(false)} />
          <Pressable onPress={endSelect} hitSlop={10} accessibilityRole="button" accessibilityLabel="Clear selection" style={{ padding: 6 }}>
            <Ionicons name="close" size={24} color={C.ink} />
          </Pressable>
        </View>
      ) : null}
      <ProductsPanel open={panel} view={view} onView={setView} onClose={() => setPanel(false)} onPosGroups={() => setCategories(true)} />
      <CategorySheet open={categories} call={call} onClose={() => { setCategories(false); setPage(1); reload(); }}
        onDone={(msg) => setResult({ title: msg, lines: [] })} />
    </View>
  );
}
