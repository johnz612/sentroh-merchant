import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/AppText";

import { useLoader } from "@/components/hooks";
import { Card, Chip, Label, s } from "@/components/ui";
import { C } from "@/lib/theme";

/**
 * "Where customers find it": the Sentroh category (Groceries, Hardware, School…) on the customer
 * app's Home. Suggestions come from the product name. Automatic = the store's category mapping or
 * what the store mainly sells. value: key or null; onChange(key | null).
 */
export default function ShopCategoryPicker({ call, keyFor, storeId, name, value, onChange, canEdit }) {
  const [typed, setTyped] = useState(name || "");
  const [showAll, setShowAll] = useState(false);
  // Ask for suggestions once typing stops.
  useEffect(() => { const t = setTimeout(() => setTyped((name || "").trim()), 600); return () => clearTimeout(t); }, [name]);
  const path = `/shop-categories${typed ? `?name=${encodeURIComponent(typed)}` : ""}`;
  const res = useLoader(() => call(path), [storeId, typed], { key: keyFor(path), refreshOnFocusMs: 600000 });
  const cats = res.data?.categories || [];
  const label = (k) => cats.find((c) => c.key === k)?.label || k;
  const storeCategory = res.data?.storeCategory;
  const suggested = (res.data?.suggestions || []).filter((x) => x.confidence >= 0.3);
  const pick = (k) => canEdit && onChange(k);
  const others = cats.filter((c) => c.key !== "OTHER" && !suggested.some((x) => x.key === c.key));

  return (
    <Card>
      <Label>Where customers find it</Label>
      <Text style={[s.sub, { marginBottom: 8 }]}>
        The Sentroh category on the customer app, like Groceries or Hardware. Automatic uses {storeCategory ? `what your store mainly sells (${label(storeCategory)})` : "your store's setting"}.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        <View style={{ marginBottom: 8 }}><Chip label="Automatic" active={!value} onPress={() => pick(null)} /></View>
        {suggested.map((x) => (
          <View key={x.key} style={{ marginBottom: 8 }}><Chip label={`${x.label} · suggested`} active={value === x.key} onPress={() => pick(x.key)} /></View>
        ))}
        {value && !suggested.some((x) => x.key === value) ? (
          <View style={{ marginBottom: 8 }}><Chip label={label(value)} active onPress={() => {}} /></View>
        ) : null}
      </View>
      {canEdit ? (
        <Pressable onPress={() => setShowAll((v) => !v)} accessibilityRole="button" hitSlop={8}>
          <Text style={{ color: C.teal, fontWeight: "700", marginBottom: showAll ? 8 : 0 }}>{showAll ? "Hide other categories" : "Choose another category"}</Text>
        </Pressable>
      ) : null}
      {showAll ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
          {others.map((c) => (
            <View key={c.key} style={{ marginBottom: 8 }}><Chip label={c.label} active={value === c.key} onPress={() => { pick(c.key); setShowAll(false); }} /></View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/**
 * Store tab: what the store mainly sells. Products with no other category show there on the
 * customer app (a hardware store: Hardware). Owner or manager.
 */
export function StoreShopCategory({ call, keyFor, storeId, canEdit, onError }) {
  const res = useLoader(() => call("/shop-categories"), [storeId], { key: keyFor("/shop-categories") });
  const [busy, setBusy] = useState(null);
  const cats = (res.data?.categories || []).filter((c) => c.key !== "OTHER");
  const current = res.data?.storeCategory || null;

  async function choose(key) {
    if (!canEdit || key === current) return;
    setBusy(key); onError?.(null);
    try {
      await call("/shop-categories/store", { method: "PUT", body: { shopCategory: key } });
      await res.reload();
    } catch (err) {
      onError?.(err);
    } finally {
      setBusy(null);
    }
  }

  if (!res.data) return null;
  return (
    <Card tone={!current ? "attention" : undefined}>
      <Label>What your store mainly sells</Label>
      <Text style={[s.sub, { marginBottom: 8 }]}>
        Where customers find your products on Sentroh, like Groceries or Hardware. You can choose differently for each product.
      </Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {cats.map((c) => (
          <View key={c.key} style={{ marginBottom: 8 }}>
            <Chip label={busy === c.key ? "Saving…" : c.label} active={current === c.key} onPress={() => choose(c.key)} />
          </View>
        ))}
      </View>
      {!canEdit ? <Text style={s.sub}>Only the owner or a manager can change this.</Text> : null}
    </Card>
  );
}
