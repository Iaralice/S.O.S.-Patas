import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { usePathname, useRouter, useSegments } from "expo-router";
import { onAuthStateChanged } from "firebase/auth";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { auth, db } from "../../firebaseConfig";

export interface HeaderProps {
  initialTab?: string;
  tabs?: string[];
  onTabPress?: (tab: string) => void;
  searchValue?: string;
  onSearchChange?: (text: string) => void;
  showSearch?: boolean;
}

function getTabFromPathname(pathname: string, tabs: string[]): string | null {
  if (pathname === "/" || pathname === "/index") {
    return tabs.includes("Adoção") ? "Adoção" : null;
  }
  if (pathname.startsWith("/report")) {
    return tabs.includes("Denúncia") ? "Denúncia" : null;
  }
  if (pathname.startsWith("/eventos")) {
    return tabs.includes("Eventos") ? "Eventos" : null;
  }
  if (pathname.startsWith("/conta")) {
    return tabs.includes("Conta") ? "Conta" : null;
  }
  return null;
}

export default function Header({
  initialTab = "Adoção",
  tabs = ["Adoção", "Eventos", "Denúncia", "Conta"],
  onTabPress,
  searchValue,
  onSearchChange,
  showSearch = true,
}: HeaderProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;
  const router = useRouter();
  const segments = useSegments() as string[];
  const pathname = usePathname();

  const [isAdmin, setIsAdmin] = useState(false);

  // Sincroniza a aba ativa com a rota atual sempre que o pathname mudar
  useEffect(() => {
    const matchedTab = getTabFromPathname(pathname, tabs);
    if (matchedTab) {
      setActiveTab(matchedTab);
    }
  }, [pathname, tabs]);

  // Checa se o usuário logado possui privilégios de admin no Firestore
  useEffect(() => {
    let ativo = true;

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        if (ativo) setIsAdmin(false);
        return;
      }

      try {
        let userData: any = null;

        const userDocRef = doc(db, "Usuarios", user.uid);
        const userSnap = await getDoc(userDocRef);

        if (userSnap.exists()) {
          userData = userSnap.data();
        } else if (user.email) {
          const q = query(
            collection(db, "Usuarios"),
            where("Email", "==", user.email.trim().toLowerCase()),
            limit(1),
          );
          const querySnap = await getDocs(q);
          if (!querySnap.empty) {
            userData = querySnap.docs[0].data();
          }
        }

        const userRole = (userData?.Role || userData?.role || "")
          .toString()
          .toLowerCase();
        const userIsAdminBool =
          userData?.IsAdmin === true ||
          userData?.isAdmin === true ||
          userData?.isAdmin === "true" ||
          userData?.IsAdmin === "true" ||
          userRole === "admin";

        if (ativo) {
          setIsAdmin(userIsAdminBool);
        }
      } catch (error) {
        console.log("Erro ao checar permissão de admin no Header:", error);
        if (ativo) setIsAdmin(false);
      }
    });

    return () => {
      ativo = false;
      unsubscribe();
    };
  }, []);

  const handleTabPress = (tab: string) => {
    setActiveTab(tab);
    if (tab === "Adoção") {
      router.push("/");
    } else if (tab === "Denúncia") {
      router.push("/report");
    } else if (tab === "Eventos") {
      router.push("/eventos");
    } else if (tab === "Conta") {
      router.push("/conta");
    }
    onTabPress?.(tab);
  };

  // Detecta '(admin)' em qualquer nível de segments (ex.: ["(admin)"] ou ["(admin)", "usuarios"])
  const isInAdminArea = segments.includes("(admin)");

  const handleToggleAdminView = () => {
    if (isInAdminArea) {
      if (router.canDismiss()) {
        router.dismissAll();
      }
      router.replace("/");
    } else {
      router.push("/(admin)");
    }
  };

  return (
    <View style={[styles.header, isDesktop && styles.headerDesktop]}>
      <View style={styles.leftSection}>
        <Image
          source={require("../../assets/images/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* Botão discreto para alternar visão do admin */}
        {isAdmin && (
          <Pressable
            style={[
              styles.adminToggleBadge,
              isInAdminArea && styles.adminToggleBadgeActive,
            ]}
            onPress={handleToggleAdminView}
            accessibilityLabel="Alternar visão entre Admin e Usuário"
          >
            <MaterialCommunityIcons
              name={
                isInAdminArea ? "account-eye-outline" : "shield-crown-outline"
              }
              size={16}
              color={isInAdminArea ? "#059669" : "#DC2626"}
            />
            <Text
              style={[
                styles.adminToggleText,
                isInAdminArea && styles.adminToggleTextActive,
              ]}
            >
              {isInAdminArea ? "Visão Usuário" : "Painel Admin"}
            </Text>
          </Pressable>
        )}
      </View>

      {isDesktop && (
        <View style={styles.navMenu}>
          {tabs.map((tab) => (
            <TouchableOpacity key={tab} onPress={() => handleTabPress(tab)}>
              <Text
                style={[
                  styles.navItem,
                  activeTab === tab && styles.navItemActive,
                ]}
              >
                {tab}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Busca (exibida no header apenas no Desktop, como no index) */}
      {isDesktop && showSearch && (
        <View style={styles.searchContainerDesktop}>
          <TextInput
            style={styles.searchInput}
            placeholder=""
            value={searchValue}
            onChangeText={onSearchChange}
          />
          <Ionicons name="search" size={20} color="#6B7280" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#F3F4F6",
    backgroundColor: "#FFFFFF",
  },
  headerDesktop: {
    paddingHorizontal: 40,
  },
  leftSection: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 45,
    height: 45,
  },
  adminToggleBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  adminToggleBadgeActive: {
    backgroundColor: "#ECFDF5",
    borderColor: "#A7F3D0",
  },
  adminToggleText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#DC2626",
  },
  adminToggleTextActive: {
    color: "#059669",
  },
  navMenu: {
    flexDirection: "row",
    gap: 20,
  },
  navItem: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#000000",
  },
  navItemActive: {
    textDecorationLine: "underline",
  },
  searchContainerDesktop: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#9CA3AF",
    borderRadius: 8,
    paddingHorizontal: 10,
    width: "50%",
    height: 36,
  },
  searchInput: {
    flex: 1,
    height: "100%",
  },
});
