import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { useRouter } from "expo-router";
import { collection, onSnapshot } from "firebase/firestore";
import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { db } from "../../firebaseConfig";
import Header from "../components/Header";

export default function AdminDashboard() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width > 768;

  const [totalPets, setTotalPets] = useState<number>(0);
  const [denunciasPendentes, setDenunciasPendentes] = useState<number>(0);
  const [totalEventos, setTotalEventos] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);

  useEffect(() => {
    // Escuta contagem de Pets
    const unsubPets = onSnapshot(
      collection(db, "Pets"),
      (snap) => setTotalPets(snap.size),
      (err) => console.log("Erro pets count:", err),
    );

    // Escuta contagem de Denúncias
    const unsubDenuncias = onSnapshot(
      collection(db, "Denuncias"),
      (snap) => {
        const pendentes = snap.docs.filter(
          (d) => d.data().Status === "Pendente" || !d.data().Status,
        ).length;
        setDenunciasPendentes(pendentes);
      },
      (err) => console.log("Erro denuncias count:", err),
    );

    // Escuta contagem de Eventos
    const unsubEventos = onSnapshot(
      collection(db, "Eventos"),
      (snap) => setTotalEventos(snap.size),
      (err) => console.log("Erro eventos count:", err),
    );

    setLoading(false);

    return () => {
      unsubPets();
      unsubDenuncias();
      unsubEventos();
    };
  }, []);

  const modules = [
    {
      id: "pets",
      title: "Gerenciar Pets",
      subtitle: "Cadastre, edite e remova pets disponíveis para adoção.",
      icon: "paw",
      badge: `${totalPets} cadastrados`,
      badgeColor: "#10B981",
      route: "/pets",
    },
    {
      id: "adocao",
      title: "Filas de Adoção & Entrevistas",
      subtitle: "Acompanhe candidatos e marque/desmarque entrevistas.",
      icon: "account-group-outline",
      badge: "Gerenciar filas",
      badgeColor: "#3B82F6",
      route: "/adocao",
    },
    {
      id: "denuncias",
      title: "Gestão de Denúncias",
      subtitle:
        "Analise relatos de maus-tratos e atualize o status da ocorrência.",
      icon: "alert-circle-outline",
      badge: `${denunciasPendentes} pendentes`,
      badgeColor: denunciasPendentes > 0 ? "#DC2626" : "#6B7280",
      route: "/report",
    },
    {
      id: "eventos",
      title: "Gerenciar Eventos",
      subtitle: "Crie e edite feiras de adoção e campanhas de doação.",
      icon: "calendar-month-outline",
      badge: `${totalEventos} eventos`,
      badgeColor: "#F59E0B",
      route: "/eventos",
    },
  ];

  return (
    <View style={styles.container}>
      <Header initialTab="Admin" showSearch={false} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={isDesktop ? styles.desktopWrapper : styles.mobileWrapper}>
          {/* Cabeçalho do Painel */}
          <View style={styles.headerBanner}>
            <View style={styles.headerTitleRow}>
              <MaterialCommunityIcons
                name="shield-crown-outline"
                size={32}
                color="#DC2626"
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Painel do Administrador</Text>
                <Text style={styles.subtitle}>
                  Gerencie cadastros, acompanhe adoções e investigue denúncias
                  em um só lugar.
                </Text>
              </View>
            </View>
          </View>

          {/* KPI Summary Cards */}
          <View style={styles.kpiRow}>
            <View style={[styles.kpiCard, isDesktop && styles.kpiCardDesktop]}>
              <View style={[styles.kpiIconBox, { backgroundColor: "#ECFDF5" }]}>
                <MaterialCommunityIcons name="paw" size={24} color="#059669" />
              </View>
              <View>
                <Text style={styles.kpiValue}>
                  {loading ? "..." : totalPets}
                </Text>
                <Text style={styles.kpiLabel}>Pets Cadastrados</Text>
              </View>
            </View>

            <View style={[styles.kpiCard, isDesktop && styles.kpiCardDesktop]}>
              <View style={[styles.kpiIconBox, { backgroundColor: "#FEF2F2" }]}>
                <MaterialCommunityIcons
                  name="alert-circle-outline"
                  size={24}
                  color="#DC2626"
                />
              </View>
              <View>
                <Text style={styles.kpiValue}>
                  {loading ? "..." : denunciasPendentes}
                </Text>
                <Text style={styles.kpiLabel}>Denúncias Pendentes</Text>
              </View>
            </View>

            <View style={[styles.kpiCard, isDesktop && styles.kpiCardDesktop]}>
              <View style={[styles.kpiIconBox, { backgroundColor: "#FFFBEB" }]}>
                <MaterialCommunityIcons
                  name="calendar-month-outline"
                  size={24}
                  color="#D97706"
                />
              </View>
              <View>
                <Text style={styles.kpiValue}>
                  {loading ? "..." : totalEventos}
                </Text>
                <Text style={styles.kpiLabel}>Eventos e Campanhas</Text>
              </View>
            </View>
          </View>

          {/* Módulos de Gestão (CRUDs) */}
          <Text style={styles.sectionTitle}>Módulos de Gestão</Text>

          <View style={styles.modulesGrid}>
            {modules.map((mod) => (
              <Pressable
                key={mod.id}
                style={({ hovered }: any) => [
                  styles.moduleCard,
                  isDesktop
                    ? styles.moduleCardDesktop
                    : styles.moduleCardMobile,
                  hovered && styles.moduleCardHovered,
                ]}
                onPress={() => router.push(mod.route as any)}
              >
                <View style={styles.moduleHeader}>
                  <View style={styles.moduleIconBox}>
                    <MaterialCommunityIcons
                      name={mod.icon as any}
                      size={28}
                      color="#DC2626"
                    />
                  </View>
                  <View
                    style={[styles.badge, { backgroundColor: mod.badgeColor }]}
                  >
                    <Text style={styles.badgeText}>{mod.badge}</Text>
                  </View>
                </View>

                <View style={styles.moduleBody}>
                  <Text style={styles.moduleTitle}>{mod.title}</Text>
                  <Text style={styles.moduleSubtitle}>{mod.subtitle}</Text>
                </View>

                <View style={styles.moduleFooter}>
                  <Text style={styles.moduleActionText}>Acessar módulo</Text>
                  <MaterialCommunityIcons
                    name="chevron-right"
                    size={20}
                    color="#DC2626"
                  />
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F6F7F2",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  desktopWrapper: {
    width: "100%",
    maxWidth: 1100,
    alignSelf: "center",
  },
  mobileWrapper: {
    width: "100%",
  },
  headerBanner: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    marginBottom: 20,
  },
  headerTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  title: {
    fontSize: 24,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  subtitle: {
    fontSize: 14,
    color: "#4B5563",
    marginTop: 4,
    lineHeight: 20,
  },
  kpiRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  kpiCard: {
    flex: 1,
    minWidth: 150,
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  kpiCardDesktop: {
    minWidth: 220,
  },
  kpiIconBox: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
  },
  kpiValue: {
    fontSize: 22,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
  },
  kpiLabel: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 14,
  },
  modulesGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 16,
  },
  moduleCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    justifyContent: "space-between",
  },
  moduleCardMobile: {
    width: "100%",
  },
  moduleCardDesktop: {
    width: "48.8%",
  },
  moduleCardHovered: {
    borderColor: "#DC2626",
    shadowColor: "#DC2626",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  moduleHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  moduleIconBox: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#FEF2F2",
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "bold",
  },
  moduleBody: {
    marginBottom: 16,
  },
  moduleTitle: {
    fontSize: 18,
    fontFamily: "Fredoka-Bold",
    fontWeight: "bold",
    color: "#111827",
    marginBottom: 6,
  },
  moduleSubtitle: {
    fontSize: 14,
    color: "#6B7280",
    lineHeight: 20,
  },
  moduleFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  moduleActionText: {
    fontSize: 14,
    fontFamily: "Fredoka-medium",
    fontWeight: "bold",
    color: "#DC2626",
  },
});
