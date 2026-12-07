import { useEffect, useState } from "react";
import { Pressable, View } from "react-native";

import { Text } from "@/components/AppText";

import { devSignInShown, listDevAccounts, setDevUser } from "@/lib/devSignIn";
import { C } from "@/lib/theme";

/**
 * DEV only: "Testing on DEV" — tap an account to sign in as it (no number, password or code).
 * Hidden in release builds and when the API does not allow it.
 */
export default function DevSignIn({ role, onSignedIn }) {
  const [accounts, setAccounts] = useState([]);
  useEffect(() => {
    let alive = true;
    if (devSignInShown) listDevAccounts(role).then((list) => { if (alive) setAccounts(list); });
    return () => { alive = false; };
  }, [role]);

  if (!accounts.length) return null;
  return (
    <View style={{ borderWidth: 1, borderColor: C.mango, borderStyle: "dashed", borderRadius: 12, padding: 12, marginBottom: 20 }}>
      <Text style={{ fontWeight: "800", color: C.ink, fontSize: 16 }}>Testing on DEV</Text>
      <Text style={{ color: C.inkSoft, marginBottom: 8 }}>Tap an account to sign in. No number or code.</Text>
      {accounts.map((a) => (
        <Pressable key={`${a.authUserId}:${a.name}`} accessibilityRole="button" accessibilityLabel={`Sign in as ${a.name}`}
          onPress={async () => { await setDevUser({ authUserId: a.authUserId, name: a.name }); onSignedIn(); }}
          style={({ pressed }) => ({ paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.line, opacity: pressed ? 0.6 : 1 })}>
          <Text style={{ fontWeight: "700", color: C.ink }}>{a.name}</Text>
          {a.detail ? <Text style={{ color: C.inkSoft, fontSize: 13 }}>{a.detail}</Text> : null}
        </Pressable>
      ))}
    </View>
  );
}
