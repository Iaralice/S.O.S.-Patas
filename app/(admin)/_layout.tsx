import { Stack, useRouter, useSegments } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { auth, db } from "../../firebaseConfig";

export default function AdminLayout() {
  const router = useRouter();
  const segments = useSegments() as string[];
  const [carregando, setCarregando] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let ativo = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!ativo) return;

      if (!user) {
        setIsAdmin(false);
        setCarregando(false);
        router.replace("/login");
        return;
      }

      try {
        const userDoc = await getDoc(doc(db, "Usuarios", user.uid));
        const permitido = userDoc.exists() && userDoc.data()?.isAdmin === true;

        if (!ativo) return;
        setIsAdmin(permitido);

        if (!permitido && segments.includes("(admin)")) {
          router.replace("/");
        }
      } catch (error) {
        console.log("Erro ao verificar permissão de admin:", error);
        if (!ativo) return;
        setIsAdmin(false);
        if (segments.includes("(admin)")) {
          router.replace("/");
        }
      } finally {
        if (ativo) setCarregando(false);
      }
    });

    return () => {
      ativo = false;
      unsubscribe();
    };
  }, [router, segments]);

  if (carregando) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!isAdmin) return null;

  return <Stack screenOptions={{ headerShown: false }} />;
}
